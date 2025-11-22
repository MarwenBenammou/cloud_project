import React from 'react';
import { FaFacebook, FaTwitter, FaWhatsapp, FaLinkedin, FaCopy } from 'react-icons/fa';
import ShareButton from './ShareButton';
import './QuoteCard.css';

const QuoteCard = ({ quote, onNewQuote }) => {
  const imageUrl = quote.image_path 
    ? `http://localhost:5000${quote.image_path}` 
    : 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800';

  const shareText = `"${quote.text}" - ${quote.author}`;
  const shareUrl = window.location.href;

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(shareText);
    alert('Citation copiée dans le presse-papiers!');
  };

  return (
    <div className="quote-card">
      <div className="quote-image-container">
        <img 
          src={imageUrl} 
          alt={quote.category} 
          className="quote-image"
          onError={(e) => {
            e.target.src = 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800';
          }}
        />
        <div className="quote-category">{quote.category}</div>
      </div>

      <div className="quote-content">
        <blockquote className="quote-text">
          "{quote.text}"
        </blockquote>
        <p className="quote-author">— {quote.author}</p>
      </div>

      <div className="quote-actions">
        <button className="btn-new-quote" onClick={onNewQuote}>
          🔄 Nouvelle Citation
        </button>
      </div>

      <div className="share-section">
        <h3>Partager cette citation</h3>
        <div className="share-buttons">
          <ShareButton
            icon={<FaFacebook />}
            label="Facebook"
            color="#1877f2"
            onClick={() => window.open(
              `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`,
              '_blank'
            )}
          />
          <ShareButton
            icon={<FaTwitter />}
            label="Twitter"
            color="#1da1f2"
            onClick={() => window.open(
              `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
              '_blank'
            )}
          />
          <ShareButton
            icon={<FaWhatsapp />}
            label="WhatsApp"
            color="#25d366"
            onClick={() => window.open(
              `https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`,
              '_blank'
            )}
          />
          <ShareButton
            icon={<FaLinkedin />}
            label="LinkedIn"
            color="#0077b5"
            onClick={() => window.open(
              `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
              '_blank'
            )}
          />
          <ShareButton
            icon={<FaCopy />}
            label="Copier"
            color="#6c757d"
            onClick={handleCopyToClipboard}
          />
        </div>
      </div>
    </div>
  );
};

export default QuoteCard;
