const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const quotesRoutes = require('./routes/quotes');

const app = express();
const PORT = process.env.PORT || 5000;

// Vérifier et créer le dossier uploads
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('📁 Dossier uploads créé');
}

// ⚠️ IMPORTANT pour déploiement multi-serveurs:
// Les images sont stockées localement sur chaque serveur backend.
// Pour un déploiement avec load balancer et plusieurs backends, vous DEVEZ:
// 1. Utiliser un stockage partagé (NFS, Azure Files, AWS EFS) monté sur /uploads
// 2. OU utiliser un service de stockage cloud (S3, Azure Blob Storage)
// 3. OU synchroniser le dossier /uploads entre tous les serveurs
// Sinon, les images uploadées sur un serveur ne seront pas visibles sur les autres.

// Middlewares
app.use(cors({
  origin: (origin, callback) => {
    // Permettre les requêtes sans origin (ex: Postman, curl)
    if (!origin) return callback(null, true);
    
    // Liste des origins autorisées depuis les variables d'environnement
    const allowedOrigins = process.env.FRONTEND_URL 
      ? process.env.FRONTEND_URL.split(',').map(url => url.trim())
      : ['http://localhost:3000'];
    
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      callback(null, true);
    } else {
      console.warn(`⚠️  Origin non autorisée: ${origin}`);
      callback(null, true); // En production, changez en: callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
app.use((req, res, next) => {
  console.log(`📡 ${req.method} ${req.path} - ${new Date().toLocaleTimeString()}`);
  next();
});

// Servir les fichiers statiques (images)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/quotes', quotesRoutes);

// Route de test
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Le serveur fonctionne correctement',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Route pour vérifier l'upload
app.get('/api/upload-test', (req, res) => {
  const uploadsPath = path.join(__dirname, 'uploads');
  fs.readdir(uploadsPath, (err, files) => {
    if (err) {
      return res.status(500).json({ error: 'Impossible de lire le dossier uploads' });
    }
    res.json({
      message: 'Dossier uploads accessible',
      filesCount: files.length,
      path: uploadsPath
    });
  });
});

// Route 404
app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});

// Gestion des erreurs
app.use((err, req, res, next) => {
  console.error('❌ Erreur serveur:', err.stack);
  res.status(500).json({ 
    error: 'Une erreur est survenue sur le serveur',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Démarrage du serveur
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🚀 Serveur Citations Inspirantes');
  console.log(`📍 Mode: ${process.env.SERVER_MODE || 'standalone'}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📡 API disponible sur: http://${HOST}:${PORT}/api`);
  console.log(`🖼️  Images disponibles: http://${HOST}:${PORT}/uploads`);
  console.log(`🏥 Health check: http://${HOST}:${PORT}/api/health`);
  console.log(`📊 Statistiques: http://${HOST}:${PORT}/api/quotes/stats/summary`);
  console.log(`🌐 CORS autorisé pour: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
});

module.exports = app;
