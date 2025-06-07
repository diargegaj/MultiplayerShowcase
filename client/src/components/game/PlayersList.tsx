import type { Player } from '@shared/schema';

interface PlayersListProps {
  players: Player[];
  currentPlayerId: number | null;
  maxPlayers: number;
}

export function PlayersList({ players, currentPlayerId, maxPlayers }: PlayersListProps) {
  const emptySlots = Math.max(0, maxPlayers - players.length);

  const getPingColor = (ping: number) => {
    if (ping < 50) return 'text-game-success';
    if (ping < 100) return 'text-game-warning';
    return 'text-game-danger';
  };

  const getPingDot = (ping: number) => {
    if (ping < 50) return 'bg-game-success';
    if (ping < 100) return 'bg-game-warning';
    return 'bg-game-danger';
  };

  return (
    <div className="p-6 border-b border-gray-600">
      <h2 className="text-lg font-semibold mb-4 flex items-center">
        <i className="fas fa-users mr-2 text-game-primary"></i>
        Players ({players.length}/{maxPlayers})
      </h2>
      
      <div className="space-y-3">
        {players.map((player) => {
          const isCurrentPlayer = player.id === currentPlayerId;
          const simulatedPing = Math.floor(Math.random() * 120) + 15;
          
          return (
            <div
              key={player.id}
              className={`flex items-center space-x-3 p-3 rounded-lg border ${
                isCurrentPlayer 
                  ? 'bg-game-primary bg-opacity-20 border-game-primary border-opacity-30' 
                  : 'bg-gray-800 border-transparent'
              }`}
            >
              <div 
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ backgroundColor: player.color }}
              >
                <i className="fas fa-user text-white"></i>
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-white">
                    {isCurrentPlayer ? 'You' : player.username}
                  </span>
                  {player.isHost && (
                    <span className="text-xs bg-game-primary text-white px-2 py-1 rounded-full">
                      HOST
                    </span>
                  )}
                </div>
                <div className="text-sm text-gray-300">
                  Score: {player.score} | Mass: {player.mass}
                  {!player.isAlive && <span className="text-red-400 ml-2">💀 Dead</span>}
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${getPingDot(simulatedPing)}`}></div>
                <span className={`text-xs ${getPingColor(simulatedPing)}`}>
                  {simulatedPing}ms
                </span>
              </div>
            </div>
          );
        })}

        {Array.from({ length: emptySlots }).map((_, index) => (
          <div
            key={`empty-${index}`}
            className="flex items-center space-x-3 p-3 bg-gray-800 bg-opacity-50 rounded-lg border-2 border-dashed border-gray-600"
          >
            <div className="w-10 h-10 rounded-full bg-gray-600 flex items-center justify-center">
              <i className="fas fa-plus text-gray-400"></i>
            </div>
            <div className="flex-1">
              <div className="font-semibold text-gray-400">Waiting for player...</div>
              <div className="text-sm text-gray-500">Slot {players.length + index + 1}/{maxPlayers}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
