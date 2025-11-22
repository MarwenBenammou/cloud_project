import React from 'react';
import './ShareButton.css';

const ShareButton = ({ icon, label, color, onClick }) => {
  return (
    <button
      className="share-button"
      style={{ '--button-color': color }}
      onClick={onClick}
      title={`Partager sur ${label}`}
    >
      <span className="share-icon">{icon}</span>
      <span className="share-label">{label}</span>
    </button>
  );
};

export default ShareButton;
