
import React, { useEffect, useState, useRef } from 'react';
import { PlayerState, PlayerAction } from '../types';
import { PHRASES_MAE, PHRASES_FILHA, PHRASES_PAI, PHRASES_FILHO } from '../constants';
import { playSpeech } from '../services/soundService';

interface FighterProps {
  state: PlayerState;
  isPlayer1: boolean;
}

const Fighter: React.FC<FighterProps> = ({ state, isPlayer1 }) => {
  const isHit = state.action === PlayerAction.HIT;
  const isAttacking = state.action === PlayerAction.ATTACK;
  const isSpinning = state.action === PlayerAction.SPIN;
  const isMagic = state.action === PlayerAction.MAGIC;
  const isSmoke = state.action === PlayerAction.SMOKE;
  const isBlocking = state.action === PlayerAction.BLOCK;
  const isDead = state.action === PlayerAction.DEAD;
  const isWin = state.action === PlayerAction.WIN;
  const isWalking = state.action === PlayerAction.WALK;
  const isIntro = state.action === PlayerAction.INTRO;
  const isInvincible = state.invincibleTimer > 0;

  const [currentPhrase, setCurrentPhrase] = useState<string>("");
  const [showPhrase, setShowPhrase] = useState(false);
  const lastSpeakTime = useRef(0);

  // Trigger phrase on attack
  useEffect(() => {
    if ((isAttacking || isSpinning || isMagic || isSmoke) && !isDead && !isIntro) {
      let phrases: string[] = [];
      
      switch(state.characterType) {
        case 'MAE': phrases = PHRASES_MAE; break;
        case 'FILHA': phrases = PHRASES_FILHA; break;
        case 'PAI': phrases = PHRASES_PAI; break;
        case 'FILHO': phrases = PHRASES_FILHO; break;
        default: phrases = PHRASES_MAE;
      }

      const chance = isPlayer1 ? 0.5 : 0.8; 
      
      if (Math.random() < chance) {
        const now = Date.now();
        const throttle = isPlayer1 ? 1200 : 900; 

        if (now - lastSpeakTime.current > throttle) {
           lastSpeakTime.current = now;
           const randIndex = Math.floor(Math.random() * phrases.length);
           const text = phrases[randIndex];
           setCurrentPhrase(text);
           setShowPhrase(true);
           
           // Pass the character type logic correctly to sound service
           playSpeech(text, state.characterType);
           
           setTimeout(() => setShowPhrase(false), 1200);
        }
      }
    }
  }, [isAttacking, isSpinning, isMagic, isSmoke, isPlayer1, isDead, isIntro, state.characterType]);

  const facingMultiplier = state.facingRight ? 1 : -1;
  
  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${state.x}px`,
    top: `${state.y}px`,
    width: `${state.width}px`,
    height: `${state.height}px`,
    transformOrigin: 'bottom center',
    transform: `
      translate3d(0, 0, ${state.z}px) 
      scaleX(${facingMultiplier}) 
      rotateY(${isHit ? 20 * -facingMultiplier : 0}deg)
    `,
    zIndex: state.z,
    transition: isIntro ? 'left 0.5s ease-out' : 'transform 0.05s',
    filter: isHit ? 'brightness(10) sepia(1) hue-rotate(-50deg)' : 'none', 
    opacity: isInvincible && !isHit ? 0.6 : 1, 
  };

  let animClass = "";
  if (isHit) animClass = "shake-effect";
  if (isDead) animClass = "opacity-100 rotate-90 translate-y-10 grayscale brightness-50";
  if (isAttacking) animClass = "translate-x-16"; 
  if (isWin) animClass = "animate-bounce";
  if (isSpinning) animClass = "animate-[spin_0.3s_linear_infinite]"; 
  if (isBlocking) animClass = "brightness-90 scale-y-95"; 
  if (isInvincible && !isHit) animClass += " animate-pulse";
  if (isWalking) animClass += " animate-[bounce_0.2s_infinite]";
  if (isSmoke) animClass += " animate-pulse";

  const renderCharacter = () => {
    switch (state.characterType) {
      case 'MAE': // Fernanda: Floral Dress, Long Hair
        return (
          <g>
             {/* Dress Body */}
             <path d="M20 160 L80 160 L75 50 L25 50 Z" fill="#3B82F6" /> {/* Blue Dress */}
             {/* Floral Pattern (Dots) */}
             <circle cx="30" cy="80" r="3" fill="white" opacity="0.6"/>
             <circle cx="60" cy="120" r="3" fill="white" opacity="0.6"/>
             <circle cx="40" cy="140" r="3" fill="white" opacity="0.6"/>
             <circle cx="70" cy="70" r="3" fill="white" opacity="0.6"/>

             {/* Arms */}
             {isAttacking ? (
                <rect x="50" y="55" width="50" height="12" fill="#dca" rx="5" />
             ) : (
                <g>
                  <rect x="15" y="55" width="12" height="50" fill="#dca" rx="5"/>
                  <rect x="73" y="55" width="12" height="50" fill="#dca" rx="5"/>
                </g>
             )}

             {/* Head */}
             <circle cx="50" cy="30" r="22" fill="#dca" />
             {/* Hair (Long Dark) */}
             <path d="M28 10 Q50 0 72 10 V60 H28 Z" fill="#222" />
             
             {/* Face */}
             <rect x="40" y="25" width="4" height="4" fill="black" />
             <rect x="56" y="25" width="4" height="4" fill="black" />
             <rect x="45" y="38" width="10" height={isAttacking ? 6 : 2} fill="#500" />
             {/* Glasses option or Angry Eyebrows */}
             <path d="M38 22 L46 25" stroke="black" strokeWidth="2" />
             <path d="M62 22 L54 25" stroke="black" strokeWidth="2" />
          </g>
        );

      case 'FILHA': // Carol: White Outfit, Ponytail
        return (
          <g>
             {/* Legs/Pants (White) */}
             <rect x="25" y="90" width="20" height="65" fill="#eee" />
             <rect x="55" y="90" width="20" height="65" fill="#eee" />
             
             {/* Torso (White Top) */}
             <rect x="25" y="45" width="50" height="50" fill="#fff" />
             <rect x="25" y="45" width="50" height="50" fill="none" stroke="#ccc" strokeWidth="1"/>

             {/* Arms */}
             {isAttacking ? (
                <rect x="50" y="50" width="45" height="10" fill="#dca" rx="4" />
             ) : (
                <g>
                  <rect x="15" y="50" width="10" height="45" fill="#dca" rx="4"/>
                  <rect x="75" y="50" width="10" height="45" fill="#dca" rx="4"/>
                </g>
             )}

             {/* Head */}
             <rect x="35" y="10" width="30" height="35" fill="#dca" rx="4"/>
             {/* Hair (Ponytail) */}
             <circle cx="50" cy="15" r="20" fill="#331" />
             <circle cx="70" cy="10" r="10" fill="#331" /> {/* The ponytail */}

             {/* Face */}
             <rect x="40" y="22" width="4" height="4" fill="black" />
             <rect x="56" y="22" width="4" height="4" fill="black" />
             <rect x="45" y="35" width="10" height={isAttacking ? 6 : 2} fill="#c06" />
          </g>
        );

      case 'PAI': // Thiago: Shorts, T-Shirt, Short Hair
        return (
           <g>
             {/* Legs */}
             <rect x="25" y="110" width="20" height="50" fill="#dca" />
             <rect x="55" y="110" width="20" height="50" fill="#dca" />
             
             {/* Shorts */}
             <rect x="20" y="80" width="60" height="40" fill="#555" />

             {/* Torso (Striped Shirt) */}
             <rect x="20" y="35" width="60" height="50" fill="#1e3a8a" />
             <rect x="20" y="45" width="60" height="5" fill="#fff" opacity="0.3" />
             <rect x="20" y="60" width="60" height="5" fill="#fff" opacity="0.3" />

             {/* Arms */}
             {isAttacking ? (
                <rect x="60" y="40" width="45" height="14" fill="#dca" />
             ) : (
                <g>
                  <rect x="10" y="40" width="14" height="45" fill="#dca" />
                  <rect x="76" y="40" width="14" height="45" fill="#dca" />
                </g>
             )}

             {/* Head */}
             <rect x="30" y="5" width="40" height="35" fill="#dca" />
             {/* Hair (Short) */}
             <rect x="30" y="0" width="40" height="10" fill="#111" />

             {/* Face (Beard stubble) */}
             <rect x="30" y="30" width="40" height="10" fill="#111" opacity="0.2" />
             <rect x="40" y="20" width="5" height="2" fill="black" />
             <rect x="55" y="20" width="5" height="2" fill="black" />
           </g>
        );

      case 'FILHO': // Kid: Cap, Smaller
        return (
           <g transform="translate(10, 30) scale(0.8)">
             {/* Legs */}
             <rect x="25" y="100" width="15" height="40" fill="#333" />
             <rect x="55" y="100" width="15" height="40" fill="#333" />
             
             {/* Torso (Hoodie) */}
             <rect x="20" y="40" width="55" height="60" fill="#dc2626" />
             {/* Hoodie pocket */}
             <path d="M30 80 L65 80 L60 70 L35 70 Z" fill="#991b1b" />

             {/* Arms */}
             {isAttacking ? (
                <rect x="60" y="50" width="40" height="10" fill="#dc2626" />
             ) : (
                <g>
                  <rect x="10" y="50" width="12" height="40" fill="#dc2626" />
                  <rect x="73" y="50" width="12" height="40" fill="#dc2626" />
                </g>
             )}

             {/* Head */}
             <rect x="30" y="10" width="35" height="35" fill="#eac" />
             
             {/* Cap (Backwards) */}
             <path d="M28 10 H68 V5 H28 Z" fill="#333" />
             <rect x="65" y="8" width="10" height="4" fill="#333" />

             {/* Face */}
             <rect x="40" y="20" width="4" height="4" fill="black" />
             <rect x="56" y="20" width="4" height="4" fill="black" />
             {/* Phone in hand if attacking? */}
           </g>
        );
        
      default: return null;
    }
  };

  return (
    <div style={baseStyle} className="relative preserve-3d">
      
      {/* Shadow */}
      <div className="absolute bottom-0 left-2 w-full h-4 bg-black/40 blur-md rounded-[100%] scale-x-125 transform translate-y-2 -z-10" />

      {/* VFX: Block Shield */}
      {isBlocking && (
        <div className="absolute top-10 -right-4 w-12 h-24 bg-blue-400/30 blur-sm rounded-full border-2 border-white mix-blend-screen z-50 animate-pulse"></div>
      )}

      {/* VFX: Spin/Magic */}
      {(isSpinning || isMagic) && (
        <div className="absolute -inset-4 rounded-full border-4 border-white opacity-50 animate-spin"></div>
      )}
      
      {/* VFX: SMOKE */}
      {isSmoke && (
         <div className="absolute -inset-20 bg-gray-500/60 rounded-full blur-xl animate-pulse z-50 mix-blend-screen"></div>
      )}

      {/* Speech Bubble */}
      {showPhrase && (
        <div 
          className="absolute -top-16 left-1/2 -translate-x-1/2 bg-white text-black px-2 py-1 border-2 border-black font-black text-[10px] whitespace-nowrap z-50 pointer-events-none"
          style={{ transform: `scaleX(${facingMultiplier})`, boxShadow: '2px 2px 0px black' }}
        >
          {currentPhrase}
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-r-2 border-b-2 border-black rotate-45"></div>
        </div>
      )}

      {/* SVG Character Sprite */}
      <div className={`w-full h-full ${animClass} relative transition-transform duration-75`}>
        <svg 
          viewBox="0 0 100 160" 
          className="w-full h-full drop-shadow-xl pixel-art" 
          preserveAspectRatio="xMidYMax"
          shapeRendering="crispEdges"
        >
            {renderCharacter()}
        </svg>
      </div>
    </div>
  );
};

export default Fighter;
