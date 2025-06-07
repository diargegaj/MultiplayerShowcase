import { useEffect, useRef, useState, useCallback } from 'react';
import type { WebSocketMessage, Player, GameRoom } from '@shared/schema';

interface GameState {
  players: Player[];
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
    room: null,
    currentPlayerId: null,
    connected: false,
    connecting: false,
    error: null,
  });
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [latency, setLatency] = useState(0);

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

          case 'chatMessage':
            setChatMessages(prev => {
              const newMessage = {
                id: message.message.id,
                message: message.message.message,
                playerUsername: message.message.playerUsername,
                timestamp: new Date(message.message.timestamp),
              };
              
              // Prevent duplicate messages
              if (!prev.find(msg => msg.id === newMessage.id)) {
                return [...prev, newMessage];
              }
              return prev;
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
  };
}
