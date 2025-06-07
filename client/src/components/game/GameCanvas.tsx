import { useEffect, useRef, useState } from 'react';
import type { Player } from '@shared/schema';

interface GameCanvasProps {
  players: Player[];
  currentPlayerId: number | null;
  onPlayerMove: (x: number, y: number) => void;
}

export function GameCanvas({ players, currentPlayerId, onPlayerMove }: GameCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [keys, setKeys] = useState<Record<string, boolean>>({});
  const animationRef = useRef<number>();

  const currentPlayer = players.find(p => p.id === currentPlayerId);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      setKeys(prev => ({ ...prev, [e.key.toLowerCase()]: true }));
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setKeys(prev => ({ ...prev, [e.key.toLowerCase()]: false }));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    if (!currentPlayer) return;

    const updatePosition = () => {
      const speed = 5;
      const player = players.find(p => p.id === currentPlayerId);
      if (!player) return;

      let newX = player.x;
      let newY = player.y;

      if (keys['w'] || keys['arrowup']) newY = Math.max(0, newY - speed);
      if (keys['s'] || keys['arrowdown']) newY = Math.min(500, newY + speed);
      if (keys['a'] || keys['arrowleft']) newX = Math.max(0, newX - speed);
      if (keys['d'] || keys['arrowright']) newX = Math.min(800, newX + speed);

      if (newX !== player.x || newY !== player.y) {
        console.log('Moving player from', player.x, player.y, 'to', newX, newY);
        onPlayerMove(newX, newY);
      }

      if (Object.values(keys).some(Boolean)) {
        animationRef.current = requestAnimationFrame(updatePosition);
      }
    };

    if (Object.values(keys).some(Boolean)) {
      animationRef.current = requestAnimationFrame(updatePosition);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [keys, players, currentPlayerId, onPlayerMove]);

  return (
    <div 
      ref={canvasRef}
      className="w-full h-full relative overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900"
    >
      {/* Grid Background */}
      <div 
        className="absolute inset-0 opacity-10" 
        style={{
          backgroundImage: `
            repeating-linear-gradient(0deg, transparent, transparent 49px, #ffffff 50px),
            repeating-linear-gradient(90deg, transparent, transparent 49px, #ffffff 50px)
          `,
          backgroundSize: '50px 50px'
        }}
      />

      {/* Players */}
      {players.map((player) => (
        <div
          key={player.id}
          className="absolute w-12 h-12 rounded-full border-4 border-white shadow-lg transform transition-transform duration-100 ease-out"
          style={{
            left: `${player.x}px`,
            top: `${player.y}px`,
            backgroundColor: player.color,
          }}
        >
          <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs font-semibold text-white px-2 py-1 rounded whitespace-nowrap"
               style={{ backgroundColor: player.color }}>
            {player.id === currentPlayerId ? 'You' : player.username}
            {player.isHost && <span className="ml-1 text-xs">👑</span>}
          </div>
          <div 
            className="w-full h-full rounded-full flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${player.color}cc, ${player.color})`
            }}
          >
            <i className="fas fa-user text-white text-lg"></i>
          </div>
        </div>
      ))}

      {/* Game Objects */}
      <div className="absolute w-8 h-8 bg-purple-500 rounded-full shadow-lg animate-pulse" 
           style={{ left: '500px', top: '100px' }}>
        <div className="w-full h-full rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center">
          <i className="fas fa-star text-white text-sm"></i>
        </div>
      </div>
      
      <div className="absolute w-8 h-8 bg-pink-500 rounded-full shadow-lg animate-pulse" 
           style={{ left: '150px', top: '400px' }}>
        <div className="w-full h-full rounded-full bg-gradient-to-br from-pink-400 to-pink-600 flex items-center justify-center">
          <i className="fas fa-gem text-white text-sm"></i>
        </div>
      </div>
    </div>
  );
}
