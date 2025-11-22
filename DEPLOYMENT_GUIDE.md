# Guide de Déploiement - Backend sur VMs Alpine Linux

## Architecture
- **pg-master**: 192.168.1.128:5432 (Base de données maître)
- **pg-slave**: 192.168.1.131:5432 (Base de données esclave - lecture seule)
- **backend-master**: VM à créer - Connectée à pg-master (lecture/écriture)
- **backend-slave**: VM à créer - Connectée à pg-slave (lecture seule)

## Étape 1: Créer les VMs Alpine Linux

### Configuration recommandée pour chaque VM:
- **OS**: Alpine Linux (dernière version)
- **RAM**: 512 MB minimum (1 GB recommandé)
- **CPU**: 1 vCore minimum
- **Disque**: 5 GB minimum
- **Network**: Bridge ou NAT avec port forwarding

### Adresses IP suggérées:
- **backend-master**: 192.168.1.132 (port 5000)
- **backend-slave**: 192.168.1.133 (port 5000)

## Étape 2: Préparer Alpine Linux sur chaque VM

### 2.1 Installer les dépendances essentielles

Connectez-vous à chaque VM et exécutez:

```bash
# Mettre à jour le système
apk update && apk upgrade

# Installer Node.js et npm
apk add nodejs npm

# Installer git (optionnel, pour cloner le repo)
apk add git

# Installer curl pour les tests
apk add curl

# Créer un utilisateur pour l'application (recommandé)
adduser -D appuser
```

### 2.2 Configurer le réseau

Vérifier la connectivité avec les bases de données:

```bash
# Installer postgresql-client pour tester
apk add postgresql-client

# Tester la connexion à pg-master (depuis backend-master VM)
psql -h 192.168.1.128 -p 5432 -U votre_user -d votre_db

# Tester la connexion à pg-slave (depuis backend-slave VM)
psql -h 192.168.1.131 -p 5432 -U votre_user -d votre_db
```

## Étape 3: Déployer le Backend

### 3.1 Transférer les fichiers

Option A - Utiliser SCP depuis votre machine:
```bash
# Créer une archive du backend
tar -czf backend.tar.gz backend/

# Transférer vers backend-master
scp backend.tar.gz root@192.168.1.132:/home/appuser/

# Transférer vers backend-slave
scp backend.tar.gz root@192.168.1.133:/home/appuser/
```

Option B - Utiliser git (si vous avez un repo):
```bash
git clone votre-repo /home/appuser/backend
```

### 3.2 Configurer backend-master (connecté à pg-master)

```bash
# Se connecter à la VM backend-master
ssh root@192.168.1.132

# Aller dans le répertoire
cd /home/appuser
tar -xzf backend.tar.gz
cd backend

# Créer le fichier .env
cat > .env << 'EOF'
# Configuration Backend Master (lecture/écriture)
PORT=5000

# Base de données pg-master
DB_HOST=192.168.1.128
DB_PORT=5432
DB_NAME=quotes_db
DB_USER=quotes_user
DB_PASSWORD=votre_mot_de_passe

# Frontend URL
FRONTEND_URL=http://localhost:3000

# Mode serveur
SERVER_MODE=master
NODE_ENV=production
EOF

# Installer les dépendances
npm install --production

# Initialiser la base de données (uniquement sur master)
npm run init-db

# Changer les permissions
chown -R appuser:appuser /home/appuser/backend
```

### 3.3 Configurer backend-slave (connecté à pg-slave)

```bash
# Se connecter à la VM backend-slave
ssh root@192.168.1.133

# Aller dans le répertoire
cd /home/appuser
tar -xzf backend.tar.gz
cd backend

# Créer le fichier .env
cat > .env << 'EOF'
# Configuration Backend Slave (lecture seule)
PORT=5000

# Base de données pg-slave
DB_HOST=192.168.1.131
DB_PORT=5432
DB_NAME=quotes_db
DB_USER=quotes_user
DB_PASSWORD=votre_mot_de_passe

# Frontend URL
FRONTEND_URL=http://localhost:3000

# Mode serveur
SERVER_MODE=slave
NODE_ENV=production
EOF

# Installer les dépendances
npm install --production

# Changer les permissions
chown -R appuser:appuser /home/appuser/backend
```

## Étape 4: Créer les services systemd (optionnel mais recommandé)

### 4.1 Sur backend-master

```bash
cat > /etc/init.d/backend << 'EOF'
#!/sbin/openrc-run

name="backend-master"
description="Backend API Master Server"
command="/usr/bin/node"
command_args="/home/appuser/backend/server.js"
command_user="appuser"
command_background=true
pidfile="/run/${RC_SVCNAME}.pid"
directory="/home/appuser/backend"

depend() {
    need net
    after firewall
}

start_pre() {
    export NODE_ENV=production
    checkpath --directory --mode 0755 --owner appuser:appuser /home/appuser/backend/uploads
}
EOF

chmod +x /etc/init.d/backend
rc-update add backend default
rc-service backend start
```

### 4.2 Sur backend-slave

```bash
cat > /etc/init.d/backend << 'EOF'
#!/sbin/openrc-run

name="backend-slave"
description="Backend API Slave Server"
command="/usr/bin/node"
command_args="/home/appuser/backend/server.js"
command_user="appuser"
command_background=true
pidfile="/run/${RC_SVCNAME}.pid"
directory="/home/appuser/backend"

depend() {
    need net
    after firewall
}

start_pre() {
    export NODE_ENV=production
    checkpath --directory --mode 0755 --owner appuser:appuser /home/appuser/backend/uploads
}
EOF

chmod +x /etc/init.d/backend
rc-update add backend default
rc-service backend start
```

## Étape 5: Démarrer les serveurs manuellement (alternative)

### Sur backend-master:
```bash
cd /home/appuser/backend
su - appuser -c "cd /home/appuser/backend && npm start"
```

### Sur backend-slave:
```bash
cd /home/appuser/backend
su - appuser -c "cd /home/appuser/backend && npm start"
```

## Étape 6: Vérifier le fonctionnement

### Tester backend-master:
```bash
curl http://192.168.1.132:5000/api/health
curl http://192.168.1.132:5000/api/quotes
```

### Tester backend-slave:
```bash
curl http://192.168.1.133:5000/api/health
curl http://192.168.1.133:5000/api/quotes
```

## Étape 7: Configuration du Load Balancer (optionnel)

Pour distribuer la charge entre les deux backends, vous pouvez utiliser nginx:

### Installer nginx sur une VM séparée ou sur votre machine:
```bash
apk add nginx

cat > /etc/nginx/nginx.conf << 'EOF'
events {
    worker_connections 1024;
}

http {
    upstream backend_pool {
        # Backend master (lecture/écriture)
        server 192.168.1.132:5000 weight=2;
        # Backend slave (lecture seule)
        server 192.168.1.133:5000 weight=1;
    }

    server {
        listen 80;

        location /api/ {
            proxy_pass http://backend_pool;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        }
    }
}
EOF

rc-service nginx start
rc-update add nginx default
```

## Étape 8: Configuration du Frontend

Mettre à jour le fichier `.env` du frontend pour pointer vers le load balancer ou directement vers backend-master:

```env
REACT_APP_API_URL=http://192.168.1.132:5000
# Ou si vous utilisez un load balancer:
# REACT_APP_API_URL=http://192.168.1.134
```

## Commandes Utiles

### Vérifier les logs:
```bash
# Voir les processus Node.js
ps aux | grep node

# Voir les connexions réseau
netstat -tulpn | grep 5000

# Tester la connexion PostgreSQL
psql -h 192.168.1.128 -U quotes_user -d quotes_db -c "SELECT version();"
```

### Redémarrer les services:
```bash
# Avec OpenRC
rc-service backend restart

# Manuellement
pkill node
su - appuser -c "cd /home/appuser/backend && npm start &"
```

### Monitoring:
```bash
# Installer htop pour monitorer
apk add htop
htop

# Vérifier l'espace disque
df -h

# Vérifier la mémoire
free -m
```

## Sécurité Recommandée

1. **Firewall**: Configurer iptables pour limiter l'accès
```bash
apk add iptables
iptables -A INPUT -p tcp --dport 5000 -j ACCEPT
iptables -A INPUT -p tcp --dport 22 -j ACCEPT
iptables -P INPUT DROP
rc-service iptables save
```

2. **Variables d'environnement sécurisées**: Ne jamais commiter les fichiers `.env`

3. **Utilisateur dédié**: Toujours exécuter l'application avec un utilisateur non-root

4. **Mises à jour régulières**:
```bash
apk update && apk upgrade
```

## Dépannage

### Le backend ne démarre pas:
```bash
# Vérifier les logs Node.js
journalctl -u backend -f

# Vérifier la configuration
cat /home/appuser/backend/.env

# Vérifier les permissions
ls -la /home/appuser/backend
```

### Connexion PostgreSQL échoue:
```bash
# Vérifier la connectivité réseau
ping 192.168.1.128
telnet 192.168.1.128 5432

# Vérifier les règles firewall sur les VMs PostgreSQL
```

### Port déjà utilisé:
```bash
# Trouver le processus utilisant le port 5000
lsof -i :5000
# ou
netstat -tulpn | grep 5000

# Tuer le processus
kill -9 <PID>
```
