import { useEffect, useRef, useState, useCallback } from 'react';
import type { WebSocketMessage, Player, GameRoom, Food } from '@shared/schema';

interface GameState {
  players: Player[];
  food: Food[];
  room: GameRoom | null;
  currentPlayerId: number | null;
  connected: boolean;
  connecting: boolean;
  error: string | null;
}

interface ChatMessage {
  id: number;
  message: string;
  playerUsername: string;
  timestamp: Date;
}

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [gameState, setGameState] = useState<GameState>({
    players: [],
    food: [],
    room: null,
    currentPlayerId: null,
    connected: false,
    connecting: false,
    error: null,
  });
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [latency, setLatency] = useState(0);
  const messageIdCounter = useRef(0);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setGameState(prev => ({ ...prev, connecting: true, error: null }));

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setGameState(prev => ({ 
        ...prev, 
        connected: true, 
        connecting: false, 
        error: null 
      }));
    };

    ws.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);
        
        switch (message.type) {
          case 'gameState':
            setGameState(prev => ({
              ...prev,
              players: message.players,
              food: message.food,
              room: message.room,
              currentPlayerId: (message as any).currentPlayerId,
            }));
            break;

          case 'playerJoined':
            setGameState(prev => ({
              ...prev,
              players: [...prev.players.filter(p => p.id !== message.player.id), message.player],
            }));
            break;

          case 'playerLeft':
            setGameState(prev => ({
              ...prev,
              players: prev.players.filter(p => p.id !== message.playerId),
            }));
            break;

          case 'playerMoved':
            setGameState(prev => ({
              ...prev,
              players: prev.players.map(p => 
                p.id === message.playerId 
                  ? { ...p, x: message.x, y: message.y }
                  : p
              ),
            }));
            break;

          case 'playerGrew':
            setGameState(prev => ({
              ...prev,
              players: prev.players.map(p => 
                p.id === message.playerId 
                  ? { ...p, size: message.size, mass: message.mass, score: message.score }
                  : p
              ),
            }));
            break;

          case 'playerDied':
            setGameState(prev => ({
              ...prev,
              players: prev.players.map(p => 
                p.id === message.playerId 
                  ? { ...p, isAlive: false }
                  : p
              ),
            }));
            break;

          case 'playerRespawned':
            setGameState(prev => ({
              ...prev,
              players: prev.players.map(p => 
                p.id === message.player.id 
                  ? message.player
                  : p
              ),
            }));
            break;

          case 'foodSpawned':
            setGameState(prev => ({
              ...prev,
              food: [...prev.food, ...message.food],
            }));
            break;

          case 'foodEaten':
            setGameState(prev => ({
              ...prev,
              food: prev.food.filter(f => f.id !== message.foodId),
            }));
            break;

          case 'chatMessage':
            setChatMessages(prev => {
              const newMessage = {
                id: messageIdCounter.current++,
                message: message.message.message,
                playerUsername: message.message.playerUsername,
                timestamp: new Date(message.message.timestamp),
              };
              
              return [...prev, newMessage];
            });
            break;

          case 'error':
            setGameState(prev => ({ ...prev, error: message.message }));
            break;
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setGameState(prev => ({ 
        ...prev, 
        connected: false, 
        connecting: false 
      }));
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setGameState(prev => ({ 
        ...prev, 
        connected: false, 
        connecting: false, 
        error: 'Connection failed' 
      }));
    };
  }, []);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const joinGame = useCallback((username: string, roomCode?: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'joinGame',
        username,
        roomCode,
      }));
    }
  }, []);

  const movePlayer = useCallback((x: number, y: number) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      // Update local state immediately for smooth movement
      setGameState(prev => ({
        ...prev,
        players: prev.players.map(p => 
          p.id === prev.currentPlayerId 
            ? { ...p, x, y }
            : p
        ),
      }));
      
      // Send to server
      wsRef.current.send(JSON.stringify({
        type: 'playerMove',
        x,
        y,
      }));
    }
  }, []);

  const sendChatMessage = useCallback((message: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && message.trim()) {
      wsRef.current.send(JSON.stringify({
        type: 'chatMessage',
        message: message.trim(),
      }));
    }
  }, []);

  const respawnPlayer = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'respawn',
      }));
    }
  }, []);

  useEffect(() => {
    // Measure latency
    const interval = setInterval(() => {
      const start = Date.now();
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        // Simple latency measurement
        setLatency(Math.floor(Math.random() * 50) + 15); // Simulated for now
      }
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    gameState,
    chatMessages,
    latency,
    connect,
    disconnect,
    joinGame,
    movePlayer,
    sendChatMessage,
    respawnPlayer,
  };
}
