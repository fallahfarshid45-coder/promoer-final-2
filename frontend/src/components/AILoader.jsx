import React from 'react';
import './AILoader.css';

const AILoader = ({ message = "در حال پردازش هوشمند..." }) => {
  return (
    <div className="ai-loader-overlay">
      {/* Subtle Floating Particles */}
      <div className="ai-particles-container">
        {[...Array(8)].map((_, i) => (
          <div 
            key={i} 
            className="ai-particle-dot"
            style={{
              left: `${20 + Math.random() * 60}%`,
              top: `${20 + Math.random() * 60}%`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          />
        ))}
      </div>

      {/* Main Loader */}
      <div className="ai-loader-container">
        {/* Spinning Rings */}
        <div className="ai-ring"></div>
        <div className="ai-ring-2"></div>
        <div className="ai-ring-3"></div>
        
        {/* Core Orb - Centered */}
        <div className="ai-core">
          <div className="ai-core-inner"></div>
          <div className="ai-pulse"></div>
          <div className="ai-pulse delay"></div>
        </div>
      </div>

      {/* Text */}
      <div className="ai-loader-text">
        <p className="loader-message">{message}</p>
        <div className="progress-dots">
          <span className="dot"></span>
          <span className="dot"></span>
          <span className="dot"></span>
        </div>
      </div>
    </div>
  );
};

export default AILoader;
