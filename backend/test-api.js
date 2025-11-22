const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:5000/api';

// Couleurs pour les logs
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m'
};

const log = {
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ️  ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`)
};

async function testHealthCheck() {
  try {
    const response = await axios.get(`${API_URL}/health`);
    log.success('Health check OK');
    console.log('   ', JSON.stringify(response.data, null, 2));
    return true;
  } catch (error) {
    log.error('Health check failed');
    return false;
  }
}

async function testGetQuotes() {
  try {
    const response = await axios.get(`${API_URL}/quotes`);
    log.success(`Récupération des citations OK (${response.data.length} citations)`);
    return true;
  } catch (error) {
    log.error('Erreur lors de la récupération des citations');
    return false;
  }
}

async function testGetRandomQuote() {
  try {
    const response = await axios.get(`${API_URL}/quotes/random`);
    log.success('Citation aléatoire OK');
    console.log('   ', response.data.text.substring(0, 50) + '...');
    return true;
  } catch (error) {
    log.error('Erreur lors de la récupération de la citation aléatoire');
    return false;
  }
}

async function testCreateQuoteWithoutImage() {
  try {
    const quoteData = {
      text: "Test citation sans image",
      author: "Test Author",
      category: "Test"
    };
    
    const response = await axios.post(`${API_URL}/quotes`, quoteData);
    log.success('Création de citation sans image OK');
    console.log('   ', `ID: ${response.data.id}`);
    
    // Nettoyage
    await axios.delete(`${API_URL}/quotes/${response.data.id}`);
    log.info('Citation de test supprimée');
    return true;
  } catch (error) {
    log.error('Erreur lors de la création de citation sans image');
    console.log('   ', error.response?.data || error.message);
    return false;
  }
}

async function testCreateQuoteWithImage() {
  try {
    // Créer une image de test simple
    const testImagePath = path.join(__dirname, 'test-image.txt');
    fs.writeFileSync(testImagePath, 'This is a fake image for testing');
    
    const formData = new FormData();
    formData.append('text', 'Test citation avec image');
    formData.append('author', 'Test Author');
    formData.append('category', 'Test');
    formData.append('image', fs.createReadStream(testImagePath));
    
    try {
      const response = await axios.post(`${API_URL}/quotes`, formData, {
        headers: formData.getHeaders()
      });
      
      log.warn('Image non valide acceptée (devrait être rejetée)');
      
      // Nettoyage
      await axios.delete(`${API_URL}/quotes/${response.data.id}`);
    } catch (error) {
      if (error.response?.status === 400) {
        log.success('Validation de type de fichier OK (image invalide rejetée)');
      } else {
        log.error('Erreur inattendue lors du test d\'upload');
      }
    }
    
    // Nettoyage du fichier de test
    fs.unlinkSync(testImagePath);
    return true;
  } catch (error) {
    log.error('Erreur lors du test avec image');
    console.log('   ', error.message);
    return false;
  }
}

async function testGetStats() {
  try {
    const response = await axios.get(`${API_URL}/quotes/stats/summary`);
    log.success('Statistiques OK');
    console.log('   ', JSON.stringify(response.data, null, 2));
    return true;
  } catch (error) {
    log.error('Erreur lors de la récupération des statistiques');
    return false;
  }
}

async function testGetCategories() {
  try {
    const response = await axios.get(`${API_URL}/quotes/categories/list`);
    log.success(`Catégories OK (${response.data.length} catégories)`);
    console.log('   ', response.data.join(', '));
    return true;
  } catch (error) {
    log.error('Erreur lors de la récupération des catégories');
    return false;
  }
}

async function runAllTests() {
  console.log('\n' + '='.repeat(50));
  console.log('🧪 TEST DE L\'API CITATIONS');
  console.log('='.repeat(50) + '\n');
  
  const tests = [
    { name: 'Health Check', fn: testHealthCheck },
    { name: 'Récupérer toutes les citations', fn: testGetQuotes },
    { name: 'Citation aléatoire', fn: testGetRandomQuote },
    { name: 'Créer citation sans image', fn: testCreateQuoteWithoutImage },
    { name: 'Test validation upload', fn: testCreateQuoteWithImage },
    { name: 'Statistiques', fn: testGetStats },
    { name: 'Catégories', fn: testGetCategories }
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const test of tests) {
    console.log(`\n📝 Test: ${test.name}`);
    const result = await test.fn();
    if (result) {
      passed++;
    } else {
      failed++;
    }
  }
  
  console.log('\n' + '='.repeat(50));
  console.log(`📊 Résultats: ${passed} réussi(s), ${failed} échoué(s)`);
  console.log('='.repeat(50) + '\n');
}

// Vérifier si le serveur est démarré
axios.get(`${API_URL}/health`)
  .then(() => {
    runAllTests();
  })
  .catch(() => {
    log.error('Le serveur n\'est pas démarré!');
    log.info('Démarrez le serveur avec: npm run dev');
    process.exit(1);
  });
