const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { upload, cleanupOnError, deleteFile } = require('../config/upload');
const path = require('path');
const fs = require('fs');

// GET /api/quotes - Récupérer toutes les citations
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM quotes ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erreur lors de la récupération des citations:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/quotes/random - Récupérer une citation aléatoire
router.get('/random', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM quotes ORDER BY RANDOM() LIMIT 1'
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Aucune citation trouvée' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erreur lors de la récupération de la citation aléatoire:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/quotes/:id - Récupérer une citation par ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM quotes WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Citation non trouvée' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erreur lors de la récupération de la citation:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/quotes - Créer une nouvelle citation
router.post('/', cleanupOnError, upload.single('image'), async (req, res) => {
  try {
    const { text, author, category } = req.body;
    const image_path = req.file ? `/uploads/${req.file.filename}` : null;
    
    // Validation
    if (!text || !author) {
      return res.status(400).json({ error: 'Le texte et l\'auteur sont requis' });
    }
    
    if (text.length > 500) {
      return res.status(400).json({ error: 'Le texte ne peut pas dépasser 500 caractères' });
    }
    
    if (author.length > 100) {
      return res.status(400).json({ error: 'Le nom de l\'auteur ne peut pas dépasser 100 caractères' });
    }
    
    // Insertion en base de données
    const result = await pool.query(
      'INSERT INTO quotes (text, author, category, image_path) VALUES ($1, $2, $3, $4) RETURNING *',
      [text, author, category || 'Général', image_path]
    );
    
    console.log(`✅ Citation créée: ID ${result.rows[0].id} par ${author}${image_path ? ' (avec image)' : ''}`);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('❌ Erreur lors de la création de la citation:', error);
    res.status(500).json({ error: 'Erreur serveur lors de la création de la citation' });
  }
});

// PUT /api/quotes/:id - Mettre à jour une citation
router.put('/:id', upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { text, author, category } = req.body;
    const image_path = req.file ? `/uploads/${req.file.filename}` : undefined;
    
    let query;
    let values;
    
    if (image_path) {
      query = 'UPDATE quotes SET text = $1, author = $2, category = $3, image_path = $4 WHERE id = $5 RETURNING *';
      values = [text, author, category, image_path, id];
    } else {
      query = 'UPDATE quotes SET text = $1, author = $2, category = $3 WHERE id = $4 RETURNING *';
      values = [text, author, category, id];
    }
    
    const result = await pool.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Citation non trouvée' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la citation:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /api/quotes/:id - Supprimer une citation
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM quotes WHERE id = $1 RETURNING *', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Citation non trouvée' });
    }
    
    // Supprimer l'image associée si elle existe
    const deletedQuote = result.rows[0];
    if (deletedQuote.image_path) {
      const filename = path.basename(deletedQuote.image_path);
      deleteFile(filename).catch(err => {
        console.error('⚠️ Erreur lors de la suppression de l\'image:', err.message);
      });
    }
    
    console.log(`✅ Citation supprimée: ID ${id}`);
    res.json({ message: 'Citation supprimée avec succès', deletedQuote });
  } catch (error) {
    console.error('❌ Erreur lors de la suppression de la citation:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/quotes/stats - Obtenir des statistiques
router.get('/stats/summary', async (req, res) => {
  try {
    const totalQuotes = await pool.query('SELECT COUNT(*) as total FROM quotes');
    const quotesWithImages = await pool.query('SELECT COUNT(*) as total FROM quotes WHERE image_path IS NOT NULL');
    const categoriesCount = await pool.query('SELECT category, COUNT(*) as count FROM quotes GROUP BY category ORDER BY count DESC');
    const recentQuotes = await pool.query('SELECT COUNT(*) as total FROM quotes WHERE created_at >= NOW() - INTERVAL \'7 days\'');
    
    res.json({
      total: parseInt(totalQuotes.rows[0].total),
      withImages: parseInt(quotesWithImages.rows[0].total),
      withoutImages: parseInt(totalQuotes.rows[0].total) - parseInt(quotesWithImages.rows[0].total),
      categories: categoriesCount.rows,
      addedLastWeek: parseInt(recentQuotes.rows[0].total)
    });
  } catch (error) {
    console.error('❌ Erreur lors de la récupération des statistiques:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/quotes/categories - Obtenir toutes les catégories
router.get('/categories/list', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT category FROM quotes ORDER BY category');
    const categories = result.rows.map(row => row.category);
    res.json(categories);
  } catch (error) {
    console.error('❌ Erreur lors de la récupération des catégories:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Gestion des erreurs Multer
router.use((error, req, res, next) => {
  if (error instanceof require('multer').MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Le fichier est trop volumineux (max 5MB)' });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ error: 'Trop de fichiers uploadés' });
    }
    return res.status(400).json({ error: `Erreur d'upload: ${error.message}` });
  }
  
  if (error) {
    console.error('❌ Erreur middleware:', error.message);
    return res.status(400).json({ error: error.message });
  }
  
  next();
});

module.exports = router;
