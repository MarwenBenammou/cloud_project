# Checklist de Déploiement Production - Application Citations

## ✅ Problèmes Corrigés

### 1. ✅ Binding du Serveur Backend

- **Problème**: Le serveur écoutait uniquement sur `localhost`, inaccessible depuis d'autres VMs
- **Solution**: Modifié pour écouter sur `0.0.0.0` (toutes les interfaces)
- **Fichier**: `backend/server.js`

### 2. ✅ Stockage des Images

- **Problème**: Images stockées localement, non partagées entre backends
- **Solution**: Ajout d'avertissements et documentation pour stockage partagé
- **Action requise**: Configurer NFS, Azure Blob Storage, ou AWS S3

### 3. ✅ Configuration Frontend Proxy

- **Problème**: Proxy hardcodé vers `localhost:5000` dans `package.json`
- **Solution**: Supprimé le proxy, utiliser `REACT_APP_API_URL` à la place
- **Fichier**: `frontend/package.json`

### 4. ✅ Configuration CORS

- **Problème**: CORS acceptait uniquement une seule origin
- **Solution**: Support de multiples origins via variable d'environnement
- **Fichier**: `backend/server.js`

### 5. ✅ Variables d'Environnement

- **Problème**: Manque de templates pour déploiement distribué
- **Solution**: Créé `.env.production.example` pour backend et frontend
- **Fichiers**: `backend/.env.production.example`, `frontend/.env.production.example`

---

## 🔧 Configuration Requise Avant Déploiement

### Architecture Cible

```
┌─────────────────┐
│  Load Balancer  │  192.168.1.134 (nginx/HAProxy)
│   (VM Alpine)   │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
┌───▼───┐ ┌──▼────┐
│Backend│ │Backend│
│Master │ │ Slave │
│  :132 │ │  :133 │
└───┬───┘ └───┬───┘
    │         │
┌───▼───┐ ┌──▼────┐
│  PG   │ │  PG   │
│Master │ │ Slave │
│  :128 │ │  :131 │
└───────┘ └───────┘

Frontend VM: 192.168.1.135:3000
```

### 1. Configuration Backend Master (VM 192.168.1.132)

**Créer `/home/appuser/backend/.env`:**

```env
PORT=5000
HOST=0.0.0.0
DB_HOST=192.168.1.128
DB_PORT=5432
DB_NAME=quotes_db
DB_USER=quotes_user
DB_PASSWORD=votre_mot_de_passe
FRONTEND_URL=http://192.168.1.134,http://192.168.1.135:3000
SERVER_MODE=master
NODE_ENV=production
```

### 2. Configuration Backend Slave (VM 192.168.1.133)

**Créer `/home/appuser/backend/.env`:**

```env
PORT=5000
HOST=0.0.0.0
DB_HOST=192.168.1.131
DB_PORT=5432
DB_NAME=quotes_db
DB_USER=quotes_user
DB_PASSWORD=votre_mot_de_passe
FRONTEND_URL=http://192.168.1.134,http://192.168.1.135:3000
SERVER_MODE=slave
NODE_ENV=production
```

### 3. Configuration Frontend (VM 192.168.1.135)

**Créer `/home/appuser/frontend/.env.production`:**

```env
REACT_APP_API_URL=http://192.168.1.134/api
NODE_ENV=production
```

### 4. Configuration Load Balancer (VM 192.168.1.134)

**Installer nginx:**

```bash
apk add nginx
```

**Configurer `/etc/nginx/nginx.conf`:**

```nginx
events {
    worker_connections 1024;
}

http {
    # Pool des backends
    upstream backend_api {
        # Backend master - poids plus élevé pour écriture
        server 192.168.1.132:5000 weight=2 max_fails=3 fail_timeout=30s;
        # Backend slave - pour lecture
        server 192.168.1.133:5000 weight=1 max_fails=3 fail_timeout=30s;
    }

    # Pool pour les images (doit pointer vers stockage partagé ou master)
    upstream backend_uploads {
        server 192.168.1.132:5000;
    }

    server {
        listen 80;
        server_name _;

        # API requests
        location /api/ {
            proxy_pass http://backend_api;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;

            # Timeouts
            proxy_connect_timeout 60s;
            proxy_send_timeout 60s;
            proxy_read_timeout 60s;
        }

        # Images statiques
        location /uploads/ {
            proxy_pass http://backend_uploads;
            proxy_set_header Host $host;

            # Cache pour images
            proxy_cache_valid 200 1h;
            expires 1h;
            add_header Cache-Control "public, immutable";
        }

        # Health check
        location /health {
            access_log off;
            return 200 "OK\n";
            add_header Content-Type text/plain;
        }
    }
}
```

**Démarrer nginx:**

```bash
rc-service nginx start
rc-update add nginx default
```

---

## 🚨 Actions Critiques Requises

### ⚠️ 1. CONFIGURER LE STOCKAGE PARTAGÉ POUR LES IMAGES

**Option A: NFS (Recommandé pour VMs)**

Sur un serveur NFS (peut être sur backend-master):

```bash
# Installer NFS
apk add nfs-utils

# Créer le dossier partagé
mkdir -p /srv/nfs/quotes-uploads
chown -R appuser:appuser /srv/nfs/quotes-uploads

# Configurer /etc/exports
echo "/srv/nfs/quotes-uploads 192.168.1.0/24(rw,sync,no_subtree_check,no_root_squash)" >> /etc/exports

# Démarrer NFS
rc-service nfs start
rc-update add nfs default
exportfs -ra
```

Sur chaque backend (master et slave):

```bash
# Installer client NFS
apk add nfs-utils

# Créer le point de montage
mkdir -p /home/appuser/backend/uploads

# Monter le volume NFS
mount -t nfs 192.168.1.132:/srv/nfs/quotes-uploads /home/appuser/backend/uploads

# Ajouter au fstab pour montage automatique
echo "192.168.1.132:/srv/nfs/quotes-uploads /home/appuser/backend/uploads nfs defaults 0 0" >> /etc/fstab

# Vérifier
df -h | grep uploads
```

**Option B: Rsync Périodique (Solution temporaire, non recommandée)**

```bash
# Sur backend-slave, créer un script de synchronisation
cat > /home/appuser/sync-uploads.sh << 'EOF'
#!/bin/sh
rsync -avz --delete root@192.168.1.132:/home/appuser/backend/uploads/ /home/appuser/backend/uploads/
EOF

chmod +x /home/appuser/sync-uploads.sh

# Ajouter au crontab (toutes les 5 minutes)
echo "*/5 * * * * /home/appuser/sync-uploads.sh" | crontab -
```

### ⚠️ 2. TESTER LA CONNECTIVITÉ

**Depuis chaque backend, tester:**

```bash
# Connexion à PostgreSQL
psql -h 192.168.1.128 -U quotes_user -d quotes_db -c "SELECT version();"

# Ping vers autres VMs
ping -c 3 192.168.1.134  # Load balancer
ping -c 3 192.168.1.135  # Frontend

# Test port backend
nc -zv 192.168.1.132 5000
nc -zv 192.168.1.133 5000
```

### ⚠️ 3. INITIALISER LA BASE DE DONNÉES

**Sur backend-master UNIQUEMENT:**

```bash
cd /home/appuser/backend
npm run init-db
```

### ⚠️ 4. CONFIGURER LES FIREWALL

**Sur chaque VM:**

```bash
# Backend VMs (132, 133)
apk add iptables
iptables -A INPUT -p tcp --dport 5000 -s 192.168.1.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 22 -j ACCEPT
iptables -P INPUT DROP
rc-service iptables save

# Load Balancer (134)
iptables -A INPUT -p tcp --dport 80 -j ACCEPT
iptables -A INPUT -p tcp --dport 22 -j ACCEPT
iptables -P INPUT DROP
rc-service iptables save

# Frontend (135)
iptables -A INPUT -p tcp --dport 3000 -j ACCEPT
iptables -A INPUT -p tcp --dport 22 -j ACCEPT
iptables -P INPUT DROP
rc-service iptables save
```

---

## 📋 Procédure de Déploiement

### 1. Déployer Backend Master (192.168.1.132)

```bash
# Transférer les fichiers
scp -r backend/ root@192.168.1.132:/home/appuser/

# Se connecter à la VM
ssh root@192.168.1.132

# Installer les dépendances
cd /home/appuser/backend
npm install --production

# Créer le fichier .env (voir configuration ci-dessus)
nano .env

# Configurer le stockage partagé (NFS ou autre)
# Voir section "Actions Critiques"

# Initialiser la base de données
npm run init-db

# Démarrer le serveur
npm start
```

### 2. Déployer Backend Slave (192.168.1.133)

```bash
# Transférer les fichiers
scp -r backend/ root@192.168.1.133:/home/appuser/

# Se connecter à la VM
ssh root@192.168.1.133

# Installer les dépendances
cd /home/appuser/backend
npm install --production

# Créer le fichier .env (voir configuration ci-dessus)
nano .env

# Configurer le stockage partagé (monter le même NFS)
# Voir section "Actions Critiques"

# Démarrer le serveur
npm start
```

### 3. Configurer Load Balancer (192.168.1.134)

```bash
ssh root@192.168.1.134

# Installer nginx
apk add nginx

# Configurer nginx (voir configuration ci-dessus)
nano /etc/nginx/nginx.conf

# Tester la configuration
nginx -t

# Démarrer nginx
rc-service nginx start
rc-update add nginx default
```

### 4. Déployer Frontend (192.168.1.135)

```bash
# Sur votre machine locale, builder le frontend
cd frontend
npm run build

# Transférer le build
scp -r build/ root@192.168.1.135:/home/appuser/frontend/

# Option A: Servir avec serve
ssh root@192.168.1.135
apk add nodejs npm
npm install -g serve
serve -s /home/appuser/frontend/build -l 3000

# Option B: Servir avec nginx
ssh root@192.168.1.135
apk add nginx
# Configurer nginx pour servir les fichiers statiques
```

---

## 🧪 Tests de Validation

### 1. Tester Backend Master

```bash
curl http://192.168.1.132:5000/api/health
curl http://192.168.1.132:5000/api/quotes
```

### 2. Tester Backend Slave

```bash
curl http://192.168.1.133:5000/api/health
curl http://192.168.1.133:5000/api/quotes
```

### 3. Tester Load Balancer

```bash
curl http://192.168.1.134/api/health
curl http://192.168.1.134/api/quotes

# Tester la répartition de charge
for i in {1..10}; do
  curl -s http://192.168.1.134/api/health | grep -o "OK"
done
```

### 4. Tester Upload d'Image

```bash
# Uploader une image via le load balancer
curl -X POST http://192.168.1.134/api/quotes \
  -F "text=Citation de test" \
  -F "author=Test" \
  -F "category=Test" \
  -F "image=@/path/to/image.jpg"

# Vérifier que l'image est accessible via les deux backends
curl -I http://192.168.1.132:5000/uploads/quote-xxxxx.jpg
curl -I http://192.168.1.133:5000/uploads/quote-xxxxx.jpg
```

### 5. Tester Frontend

```bash
# Ouvrir dans un navigateur
http://192.168.1.135:3000

# Vérifier que l'API est accessible
# Ouvrir la console développeur et vérifier les requêtes réseau
```

---

## 🔍 Monitoring et Maintenance

### Commandes Utiles

**Vérifier les logs backend:**

```bash
# Logs du processus Node.js
tail -f /var/log/backend.log

# Logs système
dmesg | tail
```

**Vérifier le statut des services:**

```bash
# Backend
ps aux | grep node

# Nginx
rc-service nginx status

# Base de données
psql -h 192.168.1.128 -U quotes_user -d quotes_db -c "SELECT pg_is_in_recovery();"
```

**Surveiller les performances:**

```bash
# CPU et RAM
htop

# Connexions réseau
netstat -tulpn | grep -E "(5000|80|5432)"

# Espace disque
df -h
du -sh /home/appuser/backend/uploads
```

### Logs à Surveiller

- ❌ Erreurs CORS
- ❌ Erreurs de connexion PostgreSQL
- ❌ Fichiers non trouvés (images)
- ⚠️ Latence élevée des requêtes
- ⚠️ Backends inaccessibles

---

## 🚨 Problèmes Connus et Solutions

### Images non visibles après upload

- **Cause**: Stockage non partagé entre backends
- **Solution**: Configurer NFS ou stockage cloud

### CORS errors dans le navigateur

- **Cause**: Frontend URL non dans FRONTEND_URL
- **Solution**: Ajouter l'URL du frontend dans la variable d'environnement

### Backend inaccessible depuis load balancer

- **Cause**: Firewall bloque les connexions
- **Solution**: Vérifier iptables et autoriser le port 5000

### Base de données read-only sur slave

- **Cause**: pg-slave en mode réplication
- **Solution**: Toutes les écritures doivent passer par backend-master

---

## 📚 Références

- [Documentation PostgreSQL Replication](https://www.postgresql.org/docs/current/warm-standby.html)
- [Nginx Load Balancing](https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/)
- [Alpine Linux Package Management](https://wiki.alpinelinux.org/wiki/Alpine_Package_Keeper)
- [React Production Build](https://create-react-app.dev/docs/production-build/)

---

## ✅ Checklist Finale

- [ ] Backend master déployé et fonctionnel
- [ ] Backend slave déployé et fonctionnel
- [ ] Load balancer nginx configuré
- [ ] Frontend buildé et déployé
- [ ] Stockage partagé NFS configuré
- [ ] Variables d'environnement configurées
- [ ] Firewall configuré sur toutes les VMs
- [ ] Tests de connectivité réussis
- [ ] Test d'upload d'image réussi
- [ ] Application accessible via load balancer
- [ ] Monitoring configuré
