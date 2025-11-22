const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configuration des uploads
const UPLOAD_CONFIG = {
  maxFileSize: 5 * 1024 * 1024, // 5MB
  allowedMimeTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'],
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
  uploadDir: path.join(__dirname, '..', 'uploads')
};

// Créer le dossier uploads s'il n'existe pas
if (!fs.existsSync(UPLOAD_CONFIG.uploadDir)) {
  fs.mkdirSync(UPLOAD_CONFIG.uploadDir, { recursive: true });
  console.log('📁 Dossier uploads créé:', UPLOAD_CONFIG.uploadDir);
}

// Configuration du storage Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_CONFIG.uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const filename = `quote-${uniqueSuffix}${ext}`;
    
    console.log(`📸 Nouveau fichier: ${filename} (Original: ${file.originalname})`);
    cb(null, filename);
  }
});

// Filtre pour valider les fichiers
const fileFilter = (req, file, cb) => {
  const mimetype = UPLOAD_CONFIG.allowedMimeTypes.includes(file.mimetype);
  const extname = UPLOAD_CONFIG.allowedExtensions.includes(
    path.extname(file.originalname).toLowerCase()
  );
  
  if (mimetype && extname) {
    console.log(`✅ Fichier accepté: ${file.originalname} (${file.mimetype})`);
    return cb(null, true);
  }
  
  console.log(`❌ Fichier rejeté: ${file.originalname} (${file.mimetype})`);
  cb(new Error(
    `Type de fichier non autorisé. Formats acceptés: ${UPLOAD_CONFIG.allowedExtensions.join(', ')}`
  ));
};

// Configuration Multer
const upload = multer({
  storage: storage,
  limits: {
    fileSize: UPLOAD_CONFIG.maxFileSize
  },
  fileFilter: fileFilter
});

// Middleware pour nettoyer les fichiers en cas d'erreur
const cleanupOnError = (req, res, next) => {
  const originalSend = res.json;
  
  res.json = function(data) {
    if (res.statusCode >= 400 && req.file) {
      const filePath = path.join(UPLOAD_CONFIG.uploadDir, req.file.filename);
      fs.unlink(filePath, (err) => {
        if (err) {
          console.error('⚠️ Erreur lors de la suppression du fichier:', err.message);
        } else {
          console.log(`🗑️ Fichier nettoyé après erreur: ${req.file.filename}`);
        }
      });
    }
    originalSend.call(this, data);
  };
  
  next();
};

// Fonction utilitaire pour supprimer un fichier
const deleteFile = (filename) => {
  return new Promise((resolve, reject) => {
    const filePath = path.join(UPLOAD_CONFIG.uploadDir, path.basename(filename));
    fs.unlink(filePath, (err) => {
      if (err) {
        console.error('⚠️ Erreur lors de la suppression:', err.message);
        reject(err);
      } else {
        console.log(`🗑️ Fichier supprimé: ${filename}`);
        resolve();
      }
    });
  });
};

// Fonction pour obtenir les infos d'un fichier
const getFileInfo = (filename) => {
  const filePath = path.join(UPLOAD_CONFIG.uploadDir, path.basename(filename));
  
  try {
    const stats = fs.statSync(filePath);
    return {
      exists: true,
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime
    };
  } catch (error) {
    return { exists: false };
  }
};

module.exports = {
  upload,
  cleanupOnError,
  deleteFile,
  getFileInfo,
  UPLOAD_CONFIG
};
