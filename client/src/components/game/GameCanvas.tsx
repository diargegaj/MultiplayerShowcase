import { useEffect, useRef, useState } from 'react';
import type { Player, Food } from '@shared/schema';

interface GameCanvasProps {
  players: Player[];
  food: Food[];
  currentPlayerId: number | null;
  onPlayerMove: (x: number, y: number) => void;
  onRespawn?: () => void;
}

export function GameCanvas({ players, food, currentPlayerId, onPlayerMove, onRespawn }: GameCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [keys, setKeys] = useState<Record<string, boolean>>({});
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const animationRef = useRef<number>();

  const currentPlayer = players.find(p => p.id === currentPlayerId);
  const isPlayerDead = currentPlayer && !currentPlayer.isAlive;

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        setMousePos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && isPlayerDead) {
        e.preventDefault();
        onRespawn?.();
        return;
      }
      setKeys(prev => ({ ...prev, [e.key.toLowerCase()]: true }));
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setKeys(prev => ({ ...prev, [e.key.toLowerCase()]: false }));
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isPlayerDead, onRespawn]);

  useEffect(() => {
    if (!currentPlayer || !currentPlayer.isAlive) return;

    const updatePosition = () => {
      const player = players.find(p => p.id === currentPlayerId);
      if (!player || !player.isAlive) return;

      // Calculate direction towards mouse
      const centerX = 700; // Canvas center
      const centerY = 450;
      const targetX = mousePos.x;
      const targetY = mousePos.y;
      
      const deltaX = targetX - centerX;
      const deltaY = targetY - centerY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      
      if (distance > 10) { // Only move if mouse is away from center
        const maxSpeed = Math.max(2, 8 - (player.size - 15) * 0.1); // Slower when bigger
        const normalizedX = deltaX / distance;
        const normalizedY = deltaY / distance;
        
        const newX = player.x + normalizedX * maxSpeed;
        const newY = player.y + normalizedY * maxSpeed;
        
        onPlayerMove(newX, newY);
      }

      animationRef.current = requestAnimationFrame(updatePosition);
    };

    animationRef.current = requestAnimationFrame(updatePosition);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [currentPlayer, players, currentPlayerId, onPlayerMove, mousePos]);

  return (
    <div 
      ref={canvasRef}
      className="w-full h-full relative overflow-hidden bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 cursor-crosshair"
    >
      {/* Grid Background */}
      <div 
        className="absolute inset-0 opacity-5" 
        style={{
          backgroundImage: `
            repeating-linear-gradient(0deg, transparent, transparent 49px, #ffffff 50px),
            repeating-linear-gradient(90deg, transparent, transparent 49px, #ffffff 50px)
          `,
          backgroundSize: '50px 50px'
        }}
      />

      {/* Food Particles */}
      {food.map((foodItem) => (
        <div
          key={foodItem.id}
          className="absolute rounded-full shadow-md transition-all duration-200"
          style={{
            left: `${foodItem.x - foodItem.size/2}px`,
            top: `${foodItem.y - foodItem.size/2}px`,
            width: `${foodItem.size}px`,
            height: `${foodItem.size}px`,
            backgroundColor: foodItem.color,
            boxShadow: `0 0 ${foodItem.size}px ${foodItem.color}40`,
          }}
        />
      ))}

      {/* Players */}
      {players.filter(player => player.isAlive).map((player) => (
        <div
          key={player.id}
          className="absolute rounded-full border-2 border-white shadow-xl transform transition-all duration-150 ease-out flex items-center justify-center"
          style={{
            left: `${player.x - player.size/2}px`,
            top: `${player.y - player.size/2}px`,
            width: `${player.size}px`,
            height: `${player.size}px`,
            backgroundColor: player.color,
            borderWidth: `${Math.max(2, player.size * 0.05)}px`,
            boxShadow: `0 0 ${player.size * 0.3}px ${player.color}60`,
            background: `radial-gradient(circle at 30% 30%, ${player.color}dd, ${player.color}99, ${player.color})`
          }}
        >
          <div 
            className="absolute -top-6 left-1/2 transform -translate-x-1/2 text-xs font-bold text-white px-2 py-1 rounded-full whitespace-nowrap bg-black bg-opacity-60"
            style={{ fontSize: `${Math.max(10, player.size * 0.15)}px` }}
          >
            {player.id === currentPlayerId ? 'You' : player.username}
            {player.isHost && <span className="ml-1">👑</span>}
          </div>
          <div 
            className="text-white font-bold text-center leading-none"
            style={{ fontSize: `${Math.max(8, player.size * 0.12)}px` }}
          >
            {Math.round(player.mass)}
          </div>
        </div>
      ))}

      {/* Death Screen */}
      {isPlayerDead && (
        <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center">
          <div className="text-center text-white">
            <h2 className="text-4xl font-bold mb-4 text-red-400">You Died!</h2>
            <p className="text-xl mb-2">Final Score: {currentPlayer?.score || 0}</p>
            <p className="text-lg mb-6">Mass: {currentPlayer?.mass || 0}</p>
            <p className="text-gray-300 mb-4">Press SPACE to respawn</p>
            <div className="animate-bounce text-3xl">⚰️</div>
          </div>
        </div>
      )}

      {/* Mouse indicator for current player */}
      {currentPlayer && currentPlayer.isAlive && (
        <div 
          className="absolute w-2 h-2 bg-white rounded-full opacity-50 pointer-events-none transform -translate-x-1 -translate-y-1"
          style={{
            left: `${mousePos.x}px`,
            top: `${mousePos.y}px`,
          }}
        />
      )}
    </div>
  );
}
