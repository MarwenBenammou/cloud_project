# Script PowerShell de déploiement pour les VMs backend
# Usage: .\deploy.ps1 -VMType [master|slave] -VMIP [IP_VM]

param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("master", "slave")]
    [string]$VMType,
    
    [Parameter(Mandatory=$true)]
    [string]$VMIP,
    
    [string]$VMUser = "root",
    [string]$AppUser = "appuser"
)

$AppDir = "/home/$AppUser/backend"

Write-Host "🚀 Déploiement du backend $VMType sur $VMIP" -ForegroundColor Green

# 1. Créer l'archive du backend
Write-Host "📦 Création de l'archive..." -ForegroundColor Yellow
Set-Location backend
tar -czf ..\backend.tar.gz *
Set-Location ..

# 2. Transférer l'archive sur la VM
Write-Host "📤 Transfert des fichiers vers $VMIP..." -ForegroundColor Yellow
scp backend.tar.gz ${VMUser}@${VMIP}:/tmp/

# 3. Préparer le script d'installation
$installScript = @"
set -e

# Installer les dépendances
echo '📥 Installation des dépendances...'
apk update
apk add nodejs npm postgresql-client curl

# Créer l'utilisateur si nécessaire
if ! id -u $AppUser > /dev/null 2>&1; then
    adduser -D $AppUser
    echo '✅ Utilisateur $AppUser créé'
fi

# Créer le répertoire de l'application
mkdir -p $AppDir
cd $AppDir

# Extraire l'archive
echo '📂 Extraction des fichiers...'
tar -xzf /tmp/backend.tar.gz -C $AppDir
rm /tmp/backend.tar.gz

# Copier le bon fichier .env
if [ '$VMType' = 'master' ]; then
    echo '🔧 Configuration pour MASTER (pg-master)...'
    cp .env.master.example .env
else
    echo '🔧 Configuration pour SLAVE (pg-slave)...'
    cp .env.slave.example .env
fi

# Installer les dépendances npm
echo '📦 Installation des packages Node.js...'
npm install --production

# Créer le répertoire uploads
mkdir -p uploads

# Changer les permissions
chown -R ${AppUser}:${AppUser} $AppDir

# Créer le service OpenRC
echo '🔧 Création du service backend...'
cat > /etc/init.d/backend << 'EOFSERVICE'
#!/sbin/openrc-run

name="backend-$VMType"
description="Backend API Server ($VMType)"
command="/usr/bin/node"
command_args="$AppDir/server.js"
command_user="$AppUser"
command_background=true
pidfile="/run/\`${RC_SVCNAME}.pid"
directory="$AppDir"

depend() {
    need net
    after firewall
}

start_pre() {
    export NODE_ENV=production
    checkpath --directory --mode 0755 --owner ${AppUser}:${AppUser} $AppDir/uploads
}
EOFSERVICE

chmod +x /etc/init.d/backend

echo '✅ Installation terminée!'
echo ''
echo '📝 Prochaines étapes:'
echo '1. Modifier le fichier .env avec vos identifiants:'
echo '   ssh $VMUser@$VMIP'
echo '   vi $AppDir/.env'
echo ''
echo '2. Démarrer le service:'
echo '   rc-service backend start'
echo ''
echo '3. Activer au démarrage:'
echo '   rc-update add backend default'
echo ''
if [ '$VMType' = 'master' ]; then
    echo '4. Initialiser la base de données (master uniquement):'
    echo '   cd $AppDir && npm run init-db'
    echo ''
fi
echo '5. Tester l API:'
echo '   curl http://${VMIP}:5000/api/health'
"@

# 4. Exécuter le script sur la VM
Write-Host "⚙️  Configuration de la VM..." -ForegroundColor Yellow
$installScript | ssh ${VMUser}@${VMIP} 'bash -s'

# Nettoyer
Remove-Item backend.tar.gz

Write-Host ""
Write-Host "✅ Déploiement terminé avec succès!" -ForegroundColor Green
Write-Host "🌐 Backend $VMType disponible sur: http://${VMIP}:5000" -ForegroundColor Cyan
Write-Host ""
Write-Host "📝 N'oubliez pas de:" -ForegroundColor Yellow
Write-Host "  1. Modifier le fichier .env avec vos identifiants DB"
Write-Host "  2. Démarrer le service: ssh ${VMUser}@${VMIP} 'rc-service backend start'"
if ($VMType -eq "master") {
    Write-Host "  3. Initialiser la DB: ssh ${VMUser}@${VMIP} 'cd $AppDir && npm run init-db'"
}
