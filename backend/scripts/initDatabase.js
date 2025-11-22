const { Pool } = require('pg');
require('dotenv').config();

// Connexion à PostgreSQL (sans spécifier la base de données)
const adminPool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: 'postgres' // Base de données par défaut
});

async function initializeDatabase() {
  try {
    console.log('🔧 Initialisation de la base de données...');

    // Créer la base de données si elle n'existe pas
    const dbName = process.env.DB_NAME;
    const checkDb = await adminPool.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbName]
    );

    if (checkDb.rows.length === 0) {
      await adminPool.query(`CREATE DATABASE ${dbName}`);
      console.log(`✅ Base de données "${dbName}" créée`);
    } else {
      console.log(`ℹ️  Base de données "${dbName}" existe déjà`);
    }

    // Se connecter à la nouvelle base de données
    const pool = new Pool({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });

    // Créer la table quotes
    await pool.query(`
      CREATE TABLE IF NOT EXISTS quotes (
        id SERIAL PRIMARY KEY,
        text TEXT NOT NULL,
        author VARCHAR(255) NOT NULL,
        category VARCHAR(100) DEFAULT 'Général',
        image_path VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Table "quotes" créée');

    // Insérer des citations d'exemple
    const sampleQuotes = [
      {
        text: "La vie, c'est comme une bicyclette, il faut avancer pour ne pas perdre l'équilibre.",
        author: "Albert Einstein",
        category: "Motivation",
        image_path: "/uploads/sample1.jpg"
      },
      {
        text: "Le succès, c'est tomber sept fois et se relever huit.",
        author: "Proverbe japonais",
        category: "Persévérance",
        image_path: "/uploads/sample2.jpg"
      },
      {
        text: "Soyez vous-même, les autres sont déjà pris.",
        author: "Oscar Wilde",
        category: "Inspiration",
        image_path: "/uploads/sample3.jpg"
      },
      {
        text: "L'avenir appartient à ceux qui croient en la beauté de leurs rêves.",
        author: "Eleanor Roosevelt",
        category: "Rêves",
        image_path: "/uploads/sample4.jpg"
      },
      {
        text: "La seule façon de faire du bon travail est d'aimer ce que vous faites.",
        author: "Steve Jobs",
        category: "Travail",
        image_path: "/uploads/sample5.jpg"
      },
      {
        text: "Ce n'est pas la montagne que nous conquérons, mais nous-mêmes.",
        author: "Edmund Hillary",
        category: "Défi",
        image_path: "/uploads/sample6.jpg"
      }
    ];

    for (const quote of sampleQuotes) {
      await pool.query(
        'INSERT INTO quotes (text, author, category, image_path) VALUES ($1, $2, $3, $4)',
        [quote.text, quote.author, quote.category, quote.image_path]
      );
    }
    console.log('✅ Citations d\'exemple insérées');

    await pool.end();
    await adminPool.end();

    console.log('🎉 Initialisation terminée avec succès!');
  } catch (error) {
    console.error('❌ Erreur lors de l\'initialisation:', error);
    process.exit(1);
  }
}

initializeDatabase();
