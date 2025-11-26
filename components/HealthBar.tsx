
import React from 'react';

interface HealthBarProps {
  health: number;
  maxHealth: number;
  name: string;
  isLeft: boolean;
}

const HealthBar: React.FC<HealthBarProps> = ({ health, maxHealth, name, isLeft }) => {
  const percentage = Math.max(0, (health / maxHealth) * 100);
  
  return (
    <div className={`flex flex-col w-full max-w-[40%] ${isLeft ? 'items-start' : 'items-end'}`}>
      <div className="mb-1 text-white font-black uppercase tracking-wider text-xs md:text-sm bg-black/50 px-2 rounded border border-white/20">
        {name}
      </div>
      <div className={`w-full h-4 md:h-6 bg-red-900 border-2 border-white relative`}>
        <div 
          className="h-full bg-gradient-to-r from-yellow-400 to-yellow-600 transition-all duration-200 ease-out"
          style={{ 
            width: `${percentage}%`,
            float: isLeft ? 'left' : 'right'
          }}
        />
      </div>
    </div>
  );
};

export default HealthBar;
