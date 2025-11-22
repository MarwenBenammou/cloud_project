import React from 'react';
import './LoadingSpinner.css';

const LoadingSpinner = () => {
  return (
    <div className="loading-spinner">
      <div className="spinner"></div>
      <p>Chargement de votre citation...</p>
    </div>
  );
};

export default LoadingSpinner;
