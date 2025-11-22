import React from 'react';
import './ErrorMessage.css';

const ErrorMessage = ({ message, onRetry }) => {
  return (
    <div className="error-message">
      <div className="error-icon">⚠️</div>
      <h2>Oups! Une erreur est survenue</h2>
      <p>{message}</p>
      {onRetry && (
        <button className="btn-retry" onClick={onRetry}>
          🔄 Réessayer
        </button>
      )}
    </div>
  );
};

export default ErrorMessage;
