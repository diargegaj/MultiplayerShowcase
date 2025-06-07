import { useState, useEffect } from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';
import { GameCanvas } from '@/components/game/GameCanvas';
import { PlayersList } from '@/components/game/PlayersList';
import { GameChat } from '@/components/game/GameChat';
import { GameOverlay } from '@/components/game/GameOverlay';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function Game() {
  const {
    gameState,
    chatMessages,
    latency,
    connect,
    disconnect,
    joinGame,
    movePlayer,
    sendChatMessage,
  } = useWebSocket();

  const [showJoinDialog, setShowJoinDialog] = useState(true);
  const [username, setUsername] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [gameTime, setGameTime] = useState(0);

  const currentPlayer = gameState.players.find(p => p.id === gameState.currentPlayerId);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  useEffect(() => {
    if (gameState.connected && gameState.room) {
      const interval = setInterval(() => {
        setGameTime(prev => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [gameState.connected, gameState.room]);

  const handleJoinGame = () => {
    if (username.trim()) {
      joinGame(username.trim(), roomCode.trim() || undefined);
      setShowJoinDialog(false);
    }
  };

  const handleLeaveGame = () => {
    disconnect();
    setShowJoinDialog(true);
    setGameTime(0);
  };

  const getConnectionStatus = () => {
    if (gameState.connecting) return { text: 'Connecting to Server...', color: 'bg-game-warning' };
    if (gameState.connected) return { text: 'Connected to Server', color: 'bg-game-success' };
    return { text: 'Disconnected', color: 'bg-game-danger' };
  };

  const status = getConnectionStatus();

  if (showJoinDialog || !gameState.room) {
    return (
      <div className="min-h-screen bg-game-dark text-white flex items-center justify-center">
        <Dialog open={showJoinDialog} onOpenChange={() => {}}>
          <DialogContent className="bg-game-panel border-gray-600">
            <DialogHeader>
              <DialogTitle className="text-white text-xl">Join Multiplayer Game</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {gameState.error && (
                <div className="bg-game-danger bg-opacity-20 border border-game-danger text-game-danger px-4 py-3 rounded-lg">
                  {gameState.error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Your Username
                </label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username..."
                  className="bg-gray-800 border-gray-600 text-white"
                  maxLength={20}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Room Code (Optional)
                </label>
                <Input
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="Leave empty to join default room"
                  className="bg-gray-800 border-gray-600 text-white"
                />
              </div>
              <Button
                onClick={handleJoinGame}
                disabled={!username.trim() || gameState.connecting}
                className="w-full bg-game-primary hover:bg-indigo-600"
              >
                {gameState.connecting ? 'Connecting...' : 'Join Game'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-game-dark text-white font-game overflow-hidden">
      {/* Top Bar */}
      <header className="bg-game-panel border-b border-gray-600 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-2xl font-bold text-white">Multiplayer Game Demo</h1>
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full animate-pulse ${status.color}`}></div>
            <span className="text-sm text-gray-300">{status.text}</span>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          <span className="text-sm text-gray-400">
            Room: <span className="text-white font-mono">{gameState.room?.code}</span>
          </span>
          <Button
            onClick={handleLeaveGame}
            className="bg-game-danger hover:bg-red-600 text-white"
          >
            <i className="fas fa-sign-out-alt mr-2"></i>
            Leave Game
          </Button>
        </div>
      </header>

      {/* Game Layout */}
      <div className="flex-1 flex">
        {/* Game Area */}
        <main className="flex-1 relative">
          <GameCanvas
            players={gameState.players}
            currentPlayerId={gameState.currentPlayerId}
            onPlayerMove={movePlayer}
          />
          <GameOverlay
            currentPlayerScore={currentPlayer?.score || 0}
            playersCount={gameState.players.length}
            gameTime={gameTime}
          />
        </main>

        {/* Sidebar */}
        <aside className="w-80 bg-game-panel border-l border-gray-600 flex flex-col">
          <PlayersList
            players={gameState.players}
            currentPlayerId={gameState.currentPlayerId}
            maxPlayers={gameState.room?.maxPlayers || 4}
          />
          <GameChat
            messages={chatMessages}
            onSendMessage={sendChatMessage}
            currentPlayerName={currentPlayer?.username || ''}
          />
        </aside>
      </div>

      {/* Controls Panel */}
      <footer className="bg-game-panel border-t border-gray-600 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-3">
              <span className="text-sm font-medium text-gray-300">Controls:</span>
              <div className="flex items-center space-x-2">
                <div className="bg-gray-700 px-2 py-1 rounded text-xs font-mono">WASD</div>
                <span className="text-xs text-gray-400">or</span>
                <div className="bg-gray-700 px-2 py-1 rounded text-xs font-mono">Arrow Keys</div>
                <span className="text-xs text-gray-400">to move</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <div className="bg-gray-700 px-2 py-1 rounded text-xs font-mono">SPACE</div>
              <span className="text-xs text-gray-400">to interact</span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <i className="fas fa-wifi text-game-success"></i>
              <span className="text-sm text-gray-300">
                Latency: <span className="text-game-success font-mono">{latency}ms</span>
              </span>
            </div>
            
            <div className="flex items-center space-x-2">
              <i className="fas fa-clock text-gray-400"></i>
              <span className="text-sm text-gray-300">
                Game Time: <span className="font-mono">
                  {Math.floor(gameTime / 60).toString().padStart(2, '0')}:
                  {(gameTime % 60).toString().padStart(2, '0')}
                </span>
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
