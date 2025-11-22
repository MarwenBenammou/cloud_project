# Déploiement Backend sur VMs Alpine Linux

## 🎯 Architecture
```
┌─────────────────┐         ┌─────────────────┐
│  pg-master      │         │  pg-slave       │
│  192.168.1.128  │         │  192.168.1.131  │
│  Port: 5432     │         │  Port: 5432     │
└────────┬────────┘         └────────┬────────┘
         │                           │
         │ Lecture/Écriture          │ Lecture seule
         │                           │
┌────────▼────────┐         ┌────────▼────────┐
│ backend-master  │         │ backend-slave   │
│ 192.168.1.132   │         │ 192.168.1.133   │
│ Port: 5000      │         │ Port: 5000      │
└─────────────────┘         └─────────────────┘
```

## 🚀 Déploiement Rapide

### Option 1: Déploiement automatique (Recommandé)

#### Windows PowerShell:
```powershell
# Déployer sur backend-master
.\deploy.ps1 -VMType master -VMIP 192.168.1.132

# Déployer sur backend-slave
.\deploy.ps1 -VMType slave -VMIP 192.168.1.133
```

#### Linux/Mac:
```bash
# Déployer sur backend-master
chmod +x deploy.sh
./deploy.sh master 192.168.1.132

# Déployer sur backend-slave
./deploy.sh slave 192.168.1.133
```

### Option 2: Déploiement manuel

Suivez le guide détaillé dans [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)

## ⚙️ Configuration Post-Déploiement

### 1. Modifier les fichiers .env sur chaque VM

**Sur backend-master (192.168.1.132):**
```bash
ssh root@192.168.1.132
vi /home/appuser/backend/.env
```

Modifier avec vos vrais identifiants:
```env
DB_HOST=192.168.1.128
DB_PORT=5432
DB_NAME=quotes_db
DB_USER=votre_user
DB_PASSWORD=votre_mot_de_passe
```

**Sur backend-slave (192.168.1.133):**
```bash
ssh root@192.168.1.133
vi /home/appuser/backend/.env
```

Modifier avec vos vrais identifiants:
```env
DB_HOST=192.168.1.131
DB_PORT=5432
DB_NAME=quotes_db
DB_USER=votre_user
DB_PASSWORD=votre_mot_de_passe
```

### 2. Initialiser la base de données (Master uniquement)

```bash
ssh root@192.168.1.132
cd /home/appuser/backend
npm run init-db
```

### 3. Démarrer les services

**Sur backend-master:**
```bash
ssh root@192.168.1.132
rc-service backend start
rc-update add backend default
```

**Sur backend-slave:**
```bash
ssh root@192.168.1.133
rc-service backend start
rc-update add backend default
```

## 🧪 Tests

### Test automatique:
```powershell
.\test-vms.ps1
```

### Test manuel:

**Backend Master:**
```bash
curl http://192.168.1.132:5000/api/health
curl http://192.168.1.132:5000/api/quotes
```

**Backend Slave:**
```bash
curl http://192.168.1.133:5000/api/health
curl http://192.168.1.133:5000/api/quotes
```

## 📝 Prérequis

### Sur vos VMs Alpine Linux:
- Node.js et npm installés
- Accès réseau aux VMs PostgreSQL
- Port 5000 ouvert

### Configuration PostgreSQL requise:

Sur vos VMs PostgreSQL, assurez-vous que:

1. **pg_hba.conf** autorise les connexions depuis les VMs backend:
```bash
# Sur pg-master et pg-slave
vi /var/lib/postgresql/data/pg_hba.conf
```

Ajouter:
```
host    all             all             192.168.1.0/24          md5
```

2. **postgresql.conf** écoute sur toutes les interfaces:
```bash
vi /var/lib/postgresql/data/postgresql.conf
```

Modifier:
```
listen_addresses = '*'
```

3. Redémarrer PostgreSQL:
```bash
rc-service postgresql restart
```

## 🔧 Commandes Utiles

### Vérifier le statut du service:
```bash
ssh root@192.168.1.132 "rc-service backend status"
```

### Voir les logs:
```bash
ssh root@192.168.1.132 "tail -f /var/log/messages | grep backend"
```

### Redémarrer le service:
```bash
ssh root@192.168.1.132 "rc-service backend restart"
```

### Arrêter le service:
```bash
ssh root@192.168.1.132 "rc-service backend stop"
```

## 🛡️ Sécurité

1. **Changez tous les mots de passe par défaut**
2. **Configurez un firewall**:
```bash
apk add iptables
iptables -A INPUT -p tcp --dport 5000 -s 192.168.1.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 22 -j ACCEPT
iptables -P INPUT DROP
rc-service iptables save
```

3. **Utilisez SSH avec clés publiques plutôt que mots de passe**

## 📚 Documentation Complète

Pour plus de détails, consultez [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)

## ❓ Dépannage

### Le backend ne se connecte pas à PostgreSQL:
```bash
# Tester la connexion depuis la VM backend
ssh root@192.168.1.132
apk add postgresql-client
psql -h 192.168.1.128 -U quotes_user -d quotes_db
```

### Port 5000 déjà utilisé:
```bash
ssh root@192.168.1.132
lsof -i :5000
kill -9 <PID>
```

### Vérifier les logs d'erreur:
```bash
ssh root@192.168.1.132
cd /home/appuser/backend
npm start
# Observer les erreurs
```

## 📞 Support

Pour toute question, référez-vous à [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) qui contient des instructions détaillées pour chaque étape.
