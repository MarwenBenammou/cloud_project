import React, { useState } from 'react';
import { FaPlus, FaTimes, FaUpload } from 'react-icons/fa';
import './AddQuoteForm.css';

const AddQuoteForm = ({ onQuoteAdded, onClose }) => {
  const [formData, setFormData] = useState({
    text: '',
    author: '',
    category: 'Motivation'
  });
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const categories = [
    'Motivation',
    'Inspiration',
    'Persévérance',
    'Rêves',
    'Travail',
    'Défi',
    'Sagesse',
    'Bonheur',
    'Succès',
    'Général'
  ];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Vérifier le type de fichier
      if (!file.type.match('image.*')) {
        setError('Veuillez sélectionner une image valide');
        return;
      }

      // Vérifier la taille (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setError('L\'image ne doit pas dépasser 5MB');
        return;
      }

      setImage(file);
      setError(null);

      // Créer un aperçu de l'image
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.text.trim() || !formData.author.trim()) {
      setError('Le texte et l\'auteur sont obligatoires');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('text', formData.text);
      formDataToSend.append('author', formData.author);
      formDataToSend.append('category', formData.category);
      
      if (image) {
        formDataToSend.append('image', image);
      }

      const response = await fetch('http://localhost:5000/api/quotes', {
        method: 'POST',
        body: formDataToSend
      });

      if (!response.ok) {
        throw new Error('Erreur lors de l\'ajout de la citation');
      }

      const newQuote = await response.json();
      
      setSuccess(true);
      setTimeout(() => {
        onQuoteAdded(newQuote);
        handleReset();
      }, 1500);

    } catch (err) {
      setError(err.message || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      text: '',
      author: '',
      category: 'Motivation'
    });
    setImage(null);
    setImagePreview(null);
    setError(null);
    setSuccess(false);
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
  };

  return (
    <div className="add-quote-modal">
      <div className="add-quote-overlay" onClick={onClose}></div>
      <div className="add-quote-container">
        <div className="add-quote-header">
          <h2><FaPlus /> Ajouter une Citation</h2>
          <button className="btn-close" onClick={onClose}>
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="add-quote-form">
          <div className="form-group">
            <label htmlFor="text">Citation *</label>
            <textarea
              id="text"
              name="text"
              value={formData.text}
              onChange={handleInputChange}
              placeholder="Entrez le texte de la citation..."
              rows="4"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="author">Auteur *</label>
            <input
              type="text"
              id="author"
              name="author"
              value={formData.author}
              onChange={handleInputChange}
              placeholder="Nom de l'auteur"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="category">Catégorie</label>
            <select
              id="category"
              name="category"
              value={formData.category}
              onChange={handleInputChange}
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="image">Image (optionnel)</label>
            <div className="image-upload-container">
              {!imagePreview ? (
                <label htmlFor="image" className="image-upload-label">
                  <FaUpload />
                  <span>Cliquez pour choisir une image</span>
                  <small>JPG, PNG, GIF (max 5MB)</small>
                </label>
              ) : (
                <div className="image-preview">
                  <img src={imagePreview} alt="Aperçu" />
                  <button 
                    type="button" 
                    className="btn-remove-image"
                    onClick={removeImage}
                  >
                    <FaTimes />
                  </button>
                </div>
              )}
              <input
                type="file"
                id="image"
                accept="image/*"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
            </div>
          </div>

          {error && (
            <div className="form-error">
              ⚠️ {error}
            </div>
          )}

          {success && (
            <div className="form-success">
              ✅ Citation ajoutée avec succès !
            </div>
          )}

          <div className="form-actions">
            <button 
              type="button" 
              className="btn-secondary"
              onClick={handleReset}
              disabled={loading}
            >
              Réinitialiser
            </button>
            <button 
              type="submit" 
              className="btn-primary"
              disabled={loading}
            >
              {loading ? 'Ajout en cours...' : 'Ajouter la Citation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddQuoteForm;
