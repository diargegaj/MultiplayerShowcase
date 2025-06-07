import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertPlayerSchema, insertChatMessageSchema, type WebSocketMessage, type Player, type Food } from "@shared/schema";
import { z } from "zod";

interface GameWebSocket extends WebSocket {
  playerId?: number;
  roomId?: number;
}

const connectedClients = new Map<number, GameWebSocket>();
const playerColors = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

// Game constants
const WORLD_WIDTH = 1400;
const WORLD_HEIGHT = 900;
const MIN_PLAYER_SIZE = 15;
const MAX_PLAYER_SIZE = 100;

function generateRoomCode(): string {
  return 'GAME-' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

function broadcastToRoom(roomId: number, message: WebSocketMessage, excludePlayerId?: number) {
  connectedClients.forEach((ws, playerId) => {
    if (ws.roomId === roomId && playerId !== excludePlayerId && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  });
}

function checkCollisions(roomId: number) {
  const players = Array.from(connectedClients.values())
    .filter(ws => ws.roomId === roomId && ws.playerId)
    .map(ws => ws.playerId!);
  
  players.forEach(async (playerId) => {
    const player = await storage.getPlayer(playerId);
    if (!player || !player.isAlive) return;

    // Check food collisions
    const roomFood = await storage.getFoodByRoom(roomId);
    roomFood.forEach(async (food) => {
      const distance = Math.sqrt(
        Math.pow(player.x - food.x, 2) + Math.pow(player.y - food.y, 2)
      );
      
      if (distance < player.size / 2 + food.size / 2) {
        // Player ate food
        const newMass = player.mass + food.value * 2;
        const newSize = Math.min(MAX_PLAYER_SIZE, Math.sqrt(newMass / Math.PI) * 2);
        const newScore = player.score + food.value;
        
        await storage.updatePlayerStats(playerId, newSize, newMass, newScore);
        await storage.removeFood(food.id);
        
        broadcastToRoom(roomId, {
          type: 'playerGrew',
          playerId,
          size: newSize,
          mass: newMass,
          score: newScore
        });
        
        broadcastToRoom(roomId, {
          type: 'foodEaten',
          foodId: food.id,
          playerId
        });
        
        // Spawn new food to maintain count
        await storage.spawnRandomFood(roomId, 1);
        const newFood = await storage.getFoodByRoom(roomId);
        broadcastToRoom(roomId, {
          type: 'foodSpawned',
          food: newFood.slice(-1)
        });
      }
    });

    // Check player vs player collisions
    for (const otherPlayerId of players) {
      if (otherPlayerId === playerId) continue;
      
      const otherPlayer = await storage.getPlayer(otherPlayerId);
      if (!otherPlayer || !otherPlayer.isAlive) continue;
      
      const distance = Math.sqrt(
        Math.pow(player.x - otherPlayer.x, 2) + Math.pow(player.y - otherPlayer.y, 2)
      );
      
      if (distance < Math.max(player.size, otherPlayer.size) / 2) {
        // Larger player eats smaller player
        if (player.size > otherPlayer.size * 1.2) {
          const massGain = otherPlayer.mass * 0.8;
          const newMass = player.mass + massGain;
          const newSize = Math.min(MAX_PLAYER_SIZE, Math.sqrt(newMass / Math.PI) * 2);
          const newScore = player.score + otherPlayer.score + 10;
          
          await storage.updatePlayerStats(playerId, newSize, newMass, newScore);
          await storage.setPlayerAlive(otherPlayerId, false);
          
          broadcastToRoom(roomId, {
            type: 'playerGrew',
            playerId,
            size: newSize,
            mass: newMass,
            score: newScore
          });
          
          broadcastToRoom(roomId, {
            type: 'playerDied',
            playerId: otherPlayerId,
            killedBy: playerId
          });
        }
      }
    }
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Create default game room
  const defaultRoom = await storage.createGameRoom({
    code: generateRoomCode(),
    name: "Agar.io Arena",
    maxPlayers: 10,
    isActive: true,
  });

  // Spawn initial food
  await storage.spawnRandomFood(defaultRoom.id, 200);

  // Game loop for collision detection
  setInterval(() => {
    checkCollisions(defaultRoom.id);
  }, 100);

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
                x: Math.random() * (WORLD_WIDTH - 200) + 100,
                y: Math.random() * (WORLD_HEIGHT - 200) + 100,
                size: MIN_PLAYER_SIZE,
                mass: 100,
                score: 0,
                isHost: existingPlayers.length === 0,
                isConnected: true,
                isAlive: true,
              });

              ws.playerId = player.id;
              ws.roomId = room.id;
              connectedClients.set(player.id, ws);

              // Send game state to new player
              const allPlayers = await storage.getPlayersByRoom(room.id);
              const roomFood = await storage.getFoodByRoom(room.id);
              ws.send(JSON.stringify({
                type: 'gameState',
                players: allPlayers,
                food: roomFood,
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
              
              const player = await storage.getPlayer(ws.playerId);
              if (!player || !player.isAlive) return;
              
              const { x, y } = message;
              
              // Apply speed based on size (bigger = slower)
              const maxSpeed = Math.max(1, 15 - (player.size - MIN_PLAYER_SIZE) * 0.2);
              const deltaX = Math.max(-maxSpeed, Math.min(maxSpeed, x - player.x));
              const deltaY = Math.max(-maxSpeed, Math.min(maxSpeed, y - player.y));
              
              const newX = Math.max(player.size/2, Math.min(WORLD_WIDTH - player.size/2, player.x + deltaX));
              const newY = Math.max(player.size/2, Math.min(WORLD_HEIGHT - player.size/2, player.y + deltaY));
              
              await storage.updatePlayerPosition(ws.playerId, newX, newY);
              
              // Broadcast movement to other players
              if (ws.roomId) {
                broadcastToRoom(ws.roomId, {
                  type: 'playerMoved',
                  playerId: ws.playerId,
                  x: newX,
                  y: newY,
                }, ws.playerId);
              }
            } catch (error) {
              console.error('Error in playerMove:', error);
            }
            break;

          case 'respawn':
            try {
              if (!ws.playerId || !ws.roomId) return;
              
              const x = Math.random() * (WORLD_WIDTH - 200) + 100;
              const y = Math.random() * (WORLD_HEIGHT - 200) + 100;
              
              await storage.respawnPlayer(ws.playerId, x, y);
              const respawnedPlayer = await storage.getPlayer(ws.playerId);
              
              if (respawnedPlayer) {
                // Send respawn confirmation to player
                ws.send(JSON.stringify({
                  type: 'playerRespawned',
                  player: respawnedPlayer,
                }));
                
                // Broadcast to others
                broadcastToRoom(ws.roomId, {
                  type: 'playerRespawned',
                  player: respawnedPlayer,
                }, ws.playerId);
              }
            } catch (error) {
              console.error('Error in respawn:', error);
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
