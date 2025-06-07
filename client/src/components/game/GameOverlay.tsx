interface GameOverlayProps {
  currentPlayerScore: number;
  playersCount: number;
  gameTime: number;
}

export function GameOverlay({ currentPlayerScore, playersCount, gameTime }: GameOverlayProps) {
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="absolute top-4 left-4 space-y-3">
      <div className="bg-black bg-opacity-50 backdrop-blur-sm rounded-lg px-4 py-2">
        <div className="text-sm text-gray-300">
          Score: <span className="text-white font-bold">{currentPlayerScore}</span>
        </div>
      </div>
      <div className="bg-black bg-opacity-50 backdrop-blur-sm rounded-lg px-4 py-2">
        <div className="text-sm text-gray-300">
          Players Online: <span className="text-white font-bold">{playersCount}</span>
        </div>
      </div>
      <div className="bg-black bg-opacity-50 backdrop-blur-sm rounded-lg px-4 py-2">
        <div className="text-sm text-gray-300">
          Game Time: <span className="text-white font-bold">{formatTime(gameTime)}</span>
        </div>
      </div>
    </div>
  );
}
