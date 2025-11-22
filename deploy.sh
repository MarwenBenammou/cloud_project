#!/bin/bash

# Script de déploiement automatique pour les VMs backend
# Usage: ./deploy.sh [master|slave] [IP_VM]

set -e

VM_TYPE=$1
VM_IP=$2
VM_USER="root"
APP_USER="appuser"
APP_DIR="/home/$APP_USER/backend"

if [ -z "$VM_TYPE" ] || [ -z "$VM_IP" ]; then
    echo "Usage: ./deploy.sh [master|slave] [IP_VM]"
    echo "Exemple: ./deploy.sh master 192.168.1.132"
    exit 1
fi

if [ "$VM_TYPE" != "master" ] && [ "$VM_TYPE" != "slave" ]; then
    echo "Type de VM invalide. Utilisez 'master' ou 'slave'"
    exit 1
fi

echo "🚀 Déploiement du backend $VM_TYPE sur $VM_IP"

# 1. Créer l'archive du backend
echo "📦 Création de l'archive..."
cd backend
tar -czf ../backend.tar.gz .
cd ..

# 2. Transférer l'archive sur la VM
echo "📤 Transfert des fichiers vers $VM_IP..."
scp backend.tar.gz $VM_USER@$VM_IP:/tmp/

# 3. Exécuter les commandes d'installation sur la VM
echo "⚙️  Configuration de la VM..."
ssh $VM_USER@$VM_IP << ENDSSH
set -e

# Installer les dépendances
echo "📥 Installation des dépendances..."
apk update
apk add nodejs npm postgresql-client curl

# Créer l'utilisateur si nécessaire
if ! id -u $APP_USER > /dev/null 2>&1; then
    adduser -D $APP_USER
    echo "✅ Utilisateur $APP_USER créé"
fi

# Créer le répertoire de l'application
mkdir -p $APP_DIR
cd $APP_DIR

# Extraire l'archive
echo "📂 Extraction des fichiers..."
tar -xzf /tmp/backend.tar.gz -C $APP_DIR
rm /tmp/backend.tar.gz

# Copier le bon fichier .env
if [ "$VM_TYPE" = "master" ]; then
    echo "🔧 Configuration pour MASTER (pg-master)..."
    cp .env.master.example .env
else
    echo "🔧 Configuration pour SLAVE (pg-slave)..."
    cp .env.slave.example .env
fi

# Demander les informations de connexion DB
echo "⚠️  N'oubliez pas de modifier le fichier .env avec vos identifiants DB!"

# Installer les dépendances npm
echo "📦 Installation des packages Node.js..."
npm install --production

# Créer le répertoire uploads
mkdir -p uploads

# Changer les permissions
chown -R $APP_USER:$APP_USER $APP_DIR

# Créer le service OpenRC
echo "🔧 Création du service backend..."
cat > /etc/init.d/backend << 'EOF'
#!/sbin/openrc-run

name="backend-$VM_TYPE"
description="Backend API Server ($VM_TYPE)"
command="/usr/bin/node"
command_args="$APP_DIR/server.js"
command_user="$APP_USER"
command_background=true
pidfile="/run/\${RC_SVCNAME}.pid"
directory="$APP_DIR"

depend() {
    need net
    after firewall
}

start_pre() {
    export NODE_ENV=production
    checkpath --directory --mode 0755 --owner $APP_USER:$APP_USER $APP_DIR/uploads
}
EOF

chmod +x /etc/init.d/backend

echo "✅ Installation terminée!"
echo ""
echo "📝 Prochaines étapes:"
echo "1. Modifier le fichier .env avec vos identifiants:"
echo "   ssh $VM_USER@$VM_IP"
echo "   vi $APP_DIR/.env"
echo ""
echo "2. Démarrer le service:"
echo "   rc-service backend start"
echo ""
echo "3. Activer au démarrage:"
echo "   rc-update add backend default"
echo ""
if [ "$VM_TYPE" = "master" ]; then
    echo "4. Initialiser la base de données (master uniquement):"
    echo "   cd $APP_DIR && npm run init-db"
    echo ""
fi
echo "5. Tester l'API:"
echo "   curl http://$VM_IP:5000/api/health"

ENDSSH

# Nettoyer
rm backend.tar.gz

echo ""
echo "✅ Déploiement terminé avec succès!"
echo "🌐 Backend $VM_TYPE disponible sur: http://$VM_IP:5000"
