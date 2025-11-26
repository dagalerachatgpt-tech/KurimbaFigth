
import React from 'react';
import { StrikerState } from '../types';

interface StrikerProps {
  state: StrikerState;
}

const Striker: React.FC<StrikerProps> = ({ state }) => {
  if (!state.active) return null;

  const style: React.CSSProperties = {
    position: 'absolute',
    left: `${state.x}px`,
    top: `${state.y + 20}px`,
    width: '80px',
    height: '80px',
    transform: `scaleX(${state.facingRight ? 1 : -1})`,
    zIndex: 50,
    transition: 'left 0.1s linear',
  };

  return (
    <div style={style}>
        {/* Pixel Art Bomb Character (Girl in Red abstract) */}
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-xl">
             {/* Dress */}
             <path d="M20 50 L80 50 L90 90 L10 90 Z" fill="red" stroke="black" strokeWidth="2" />
             {/* Head */}
             <circle cx="50" cy="30" r="15" fill="#8d5524" stroke="black" strokeWidth="2" />
             <path d="M35 15 Q50 5 65 15 L65 30 L35 30 Z" fill="black" /> {/* Hair */}
             {/* Spinning Effect */}
             <path d="M10 60 Q50 100 90 60" stroke="white" strokeWidth="4" fill="none" opacity="0.5" className="animate-spin origin-center" />
        </svg>
    </div>
  );
};

export default Striker;
