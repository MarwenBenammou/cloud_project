# 🔑 Aide-Mémoire SSH - Gestion des VMs Backend

## Connexion aux VMs

### Backend Master
```bash
ssh root@192.168.1.132
```

### Backend Slave
```bash
ssh root@192.168.1.133
```

### PostgreSQL Master
```bash
ssh root@192.168.1.128
```

### PostgreSQL Slave
```bash
ssh root@192.168.1.131
```

## 🛠️ Commandes de Gestion du Service

### Démarrer le backend
```bash
rc-service backend start
```

### Arrêter le backend
```bash
rc-service backend stop
```

### Redémarrer le backend
```bash
rc-service backend restart
```

### Vérifier le statut
```bash
rc-service backend status
```

### Activer au démarrage
```bash
rc-update add backend default
```

### Désactiver au démarrage
```bash
rc-update del backend default
```

## 📊 Monitoring

### Voir les processus Node.js
```bash
ps aux | grep node
```

### Voir les connexions réseau
```bash
netstat -tulpn | grep 5000
```

### Utilisation CPU/Mémoire
```bash
apk add htop
htop
```

### Espace disque
```bash
df -h
```

### Mémoire disponible
```bash
free -m
```

## 🔍 Logs et Debugging

### Logs système
```bash
tail -f /var/log/messages
```

### Démarrer manuellement (pour voir les logs)
```bash
rc-service backend stop
cd /home/appuser/backend
su - appuser -c "cd /home/appuser/backend && npm start"
```

### Vérifier les erreurs Node.js
```bash
cd /home/appuser/backend
npm start 2>&1 | tee error.log
```

## 🗄️ Gestion PostgreSQL

### Se connecter à la base de données
```bash
# Depuis backend-master (connecté à pg-master)
psql -h 192.168.1.128 -U quotes_user -d quotes_db

# Depuis backend-slave (connecté à pg-slave)
psql -h 192.168.1.131 -U quotes_user -d quotes_db
```

### Vérifier la connexion PostgreSQL
```bash
psql -h 192.168.1.128 -U quotes_user -d quotes_db -c "SELECT version();"
```

### Lister les tables
```bash
psql -h 192.168.1.128 -U quotes_user -d quotes_db -c "\dt"
```

### Compter les citations
```bash
psql -h 192.168.1.128 -U quotes_user -d quotes_db -c "SELECT COUNT(*) FROM quotes;"
```

## 📝 Gestion des Fichiers

### Éditer le fichier .env
```bash
vi /home/appuser/backend/.env
# ou
nano /home/appuser/backend/.env
```

### Voir les variables d'environnement
```bash
cat /home/appuser/backend/.env
```

### Lister les fichiers uploadés
```bash
ls -lah /home/appuser/backend/uploads/
```

### Voir l'espace utilisé par uploads
```bash
du -sh /home/appuser/backend/uploads/
```

## 🔧 Maintenance

### Mettre à jour le système
```bash
apk update && apk upgrade
```

### Mettre à jour les dépendances npm
```bash
cd /home/appuser/backend
npm update
```

### Nettoyer les anciens packages
```bash
npm prune --production
```

### Vider le cache npm
```bash
npm cache clean --force
```

## 🚨 Dépannage

### Tuer un processus Node.js bloqué
```bash
# Trouver le PID
ps aux | grep node

# Tuer le processus
kill -9 <PID>

# Ou tuer tous les processus Node
pkill -9 node
```

### Libérer le port 5000
```bash
# Trouver le processus utilisant le port
lsof -i :5000
# ou
netstat -tulpn | grep 5000

# Tuer le processus
kill -9 <PID>
```

### Réinitialiser les permissions
```bash
chown -R appuser:appuser /home/appuser/backend
chmod -R 755 /home/appuser/backend
chmod -R 755 /home/appuser/backend/uploads
```

### Tester la connectivité réseau
```bash
# Ping vers les VMs PostgreSQL
ping -c 4 192.168.1.128
ping -c 4 192.168.1.131

# Tester le port PostgreSQL
telnet 192.168.1.128 5432
# ou
nc -zv 192.168.1.128 5432
```

## 🔐 Sécurité

### Voir les règles firewall
```bash
iptables -L -n -v
```

### Sauvegarder les règles firewall
```bash
rc-service iptables save
```

### Afficher les connexions actives
```bash
netstat -an | grep ESTABLISHED
```

## 💾 Sauvegarde

### Sauvegarder le dossier backend
```bash
tar -czf backend-backup-$(date +%Y%m%d).tar.gz /home/appuser/backend
```

### Sauvegarder uniquement les uploads
```bash
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz /home/appuser/backend/uploads
```

### Restaurer depuis une sauvegarde
```bash
cd /home/appuser
tar -xzf backend-backup-20250105.tar.gz
chown -R appuser:appuser backend
```

## 🧪 Tests API depuis la VM

### Test de santé
```bash
curl http://localhost:5000/api/health
```

### Récupérer toutes les citations
```bash
curl http://localhost:5000/api/quotes
```

### Récupérer une citation spécifique
```bash
curl http://localhost:5000/api/quotes/1
```

### Ajouter une citation (POST)
```bash
curl -X POST http://localhost:5000/api/quotes \
  -H "Content-Type: application/json" \
  -d '{"text":"Test citation","author":"Test Author","category":"motivation"}'
```

## 📡 Tests depuis votre machine Windows

### PowerShell
```powershell
# Test de santé backend-master
Invoke-RestMethod -Uri "http://192.168.1.132:5000/api/health"

# Test de santé backend-slave
Invoke-RestMethod -Uri "http://192.168.1.133:5000/api/health"

# Récupérer les citations depuis master
Invoke-RestMethod -Uri "http://192.168.1.132:5000/api/quotes"

# Récupérer les citations depuis slave
Invoke-RestMethod -Uri "http://192.168.1.133:5000/api/quotes"
```

## 🔄 Redéploiement Rapide

### Script de redéploiement complet
```bash
# Arrêter le service
rc-service backend stop

# Sauvegarder l'ancien code
mv /home/appuser/backend /home/appuser/backend.old

# Extraire le nouveau code
mkdir -p /home/appuser/backend
cd /home/appuser/backend
tar -xzf /tmp/backend.tar.gz

# Copier l'ancien .env
cp /home/appuser/backend.old/.env /home/appuser/backend/.env

# Copier les uploads
cp -r /home/appuser/backend.old/uploads/* /home/appuser/backend/uploads/

# Installer les dépendances
npm install --production

# Ajuster les permissions
chown -R appuser:appuser /home/appuser/backend

# Redémarrer
rc-service backend start
```

## 🆘 Commandes d'Urgence

### Redémarrage complet de la VM
```bash
reboot
```

### Arrêt de la VM
```bash
poweroff
```

### Vérifier l'uptime
```bash
uptime
```

### Voir l'historique des commandes
```bash
history
```

## 📞 Informations Système

### Version d'Alpine Linux
```bash
cat /etc/alpine-release
```

### Version de Node.js
```bash
node --version
```

### Version de npm
```bash
npm --version
```

### Informations réseau
```bash
ifconfig
# ou
ip addr show
```

### Routes réseau
```bash
ip route show
```
