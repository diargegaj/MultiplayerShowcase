import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertPlayerSchema, insertChatMessageSchema, type WebSocketMessage, type Player } from "@shared/schema";
import { z } from "zod";

interface GameWebSocket extends WebSocket {
  playerId?: number;
  roomId?: number;
}

const connectedClients = new Map<number, GameWebSocket>();
const playerColors = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

function generateRoomCode(): string {
  return 'GAME-' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

function broadcastToRoom(roomId: number, message: WebSocketMessage, excludePlayerId?: number) {
  for (const [playerId, ws] of connectedClients.entries()) {
    if (ws.roomId === roomId && playerId !== excludePlayerId && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Create default game room
  const defaultRoom = await storage.createGameRoom({
    code: generateRoomCode(),
    name: "Default Game Room",
    maxPlayers: 4,
    isActive: true,
  });

  // WebSocket server
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws: GameWebSocket, req) => {
    console.log('WebSocket connection established');

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'joinGame':
            try {
              const { username, roomCode } = message;
              
              if (!username) {
                ws.send(JSON.stringify({ type: 'error', message: 'Username is required' }));
                return;
              }

              // Get or create room
              let room = roomCode ? await storage.getGameRoomByCode(roomCode) : defaultRoom;
              if (!room) {
                ws.send(JSON.stringify({ type: 'error', message: 'Room not found' }));
                return;
              }

              // Check if room is full
              const existingPlayers = await storage.getPlayersByRoom(room.id);
              if (existingPlayers.length >= room.maxPlayers) {
                ws.send(JSON.stringify({ type: 'error', message: 'Room is full' }));
                return;
              }

              // Create player
              const colorIndex = existingPlayers.length % playerColors.length;
              const player = await storage.createPlayer({
                username,
                roomId: room.id,
                color: playerColors[colorIndex],
                x: 200 + Math.random() * 300,
                y: 150 + Math.random() * 200,
                score: 0,
                isHost: existingPlayers.length === 0,
                isConnected: true,
              });

              ws.playerId = player.id;
              ws.roomId = room.id;
              connectedClients.set(player.id, ws);

              // Send game state to new player
              const allPlayers = await storage.getPlayersByRoom(room.id);
              ws.send(JSON.stringify({
                type: 'gameState',
                players: allPlayers,
                room,
                currentPlayerId: player.id,
              }));

              // Broadcast new player to others
              broadcastToRoom(room.id, {
                type: 'playerJoined',
                player,
              }, player.id);

            } catch (error) {
              console.error('Error in joinGame:', error);
              ws.send(JSON.stringify({ type: 'error', message: 'Failed to join game' }));
            }
            break;

          case 'playerMove':
            try {
              if (!ws.playerId) return;
              
              const { x, y } = message;
              await storage.updatePlayerPosition(ws.playerId, x, y);
              
              // Broadcast movement to other players
              if (ws.roomId) {
                broadcastToRoom(ws.roomId, {
                  type: 'playerMoved',
                  playerId: ws.playerId,
                  x,
                  y,
                }, ws.playerId);
              }
            } catch (error) {
              console.error('Error in playerMove:', error);
            }
            break;

          case 'chatMessage':
            try {
              if (!ws.playerId || !ws.roomId) return;
              
              const validatedMessage = insertChatMessageSchema.parse({
                roomId: ws.roomId,
                playerId: ws.playerId,
                message: message.message,
              });

              const chatMessage = await storage.createChatMessage(validatedMessage);
              const player = await storage.getPlayer(ws.playerId);
              
              if (player) {
                const messageWithUsername = {
                  ...chatMessage,
                  playerUsername: player.username,
                };

                // Broadcast to all players in room including sender
                broadcastToRoom(ws.roomId, {
                  type: 'chatMessage',
                  message: messageWithUsername,
                });
                
                // Also send to sender
                ws.send(JSON.stringify({
                  type: 'chatMessage',
                  message: messageWithUsername,
                }));
              }
            } catch (error) {
              console.error('Error in chatMessage:', error);
            }
            break;
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    });

    ws.on('close', async () => {
      console.log('WebSocket connection closed');
      
      if (ws.playerId && ws.roomId) {
        await storage.setPlayerConnected(ws.playerId, false);
        connectedClients.delete(ws.playerId);
        
        // Broadcast player left to others
        broadcastToRoom(ws.roomId, {
          type: 'playerLeft',
          playerId: ws.playerId,
        });
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  // REST API routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.post('/api/rooms', async (req, res) => {
    try {
      const room = await storage.createGameRoom({
        code: generateRoomCode(),
        name: req.body.name || "Game Room",
        maxPlayers: req.body.maxPlayers || 4,
        isActive: true,
      });
      res.json(room);
    } catch (error) {
      console.error('Error creating room:', error);
      res.status(500).json({ error: 'Failed to create room' });
    }
  });

  return httpServer;
}
