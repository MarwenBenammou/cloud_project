import React, { useState, useEffect } from 'react';
import QuoteCard from './components/QuoteCard';
import LoadingSpinner from './components/LoadingSpinner';
import ErrorMessage from './components/ErrorMessage';
import AddQuoteForm from './components/AddQuoteForm';
import { fetchRandomQuote } from './services/api';
import { FaPlus } from 'react-icons/fa';
import './App.css';

function App() {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const loadRandomQuote = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchRandomQuote();
      setQuote(data);
    } catch (err) {
      setError(err.message || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRandomQuote();
  }, []);

  const handleNewQuote = () => {
    loadRandomQuote();
  };

  const handleQuoteAdded = (newQuote) => {
    setQuote(newQuote);
    setShowAddForm(false);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>✨ Citations Inspirantes ✨</h1>
        <p>Découvrez une nouvelle source d'inspiration chaque jour</p>
        <button 
          className="btn-add-quote" 
          onClick={() => setShowAddForm(true)}
          title="Ajouter une citation"
        >
          <FaPlus /> Ajouter une Citation
        </button>
      </header>

      <main className="App-main">
        {loading && <LoadingSpinner />}
        {error && <ErrorMessage message={error} onRetry={loadRandomQuote} />}
        {!loading && !error && quote && (
          <QuoteCard quote={quote} onNewQuote={handleNewQuote} />
        )}
      </main>

      {showAddForm && (
        <AddQuoteForm 
          onQuoteAdded={handleQuoteAdded}
          onClose={() => setShowAddForm(false)}
        />
      )}

      <footer className="App-footer">
        <p>© 2025 Citations Inspirantes - Tous droits réservés</p>
      </footer>
    </div>
  );
}

export default App;
