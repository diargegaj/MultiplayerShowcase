import { users, gameRooms, players, food, chatMessages, type User, type InsertUser, type GameRoom, type InsertGameRoom, type Player, type InsertPlayer, type Food, type InsertFood, type ChatMessage, type InsertChatMessage } from "@shared/schema";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  createGameRoom(room: InsertGameRoom): Promise<GameRoom>;
  getGameRoom(id: number): Promise<GameRoom | undefined>;
  getGameRoomByCode(code: string): Promise<GameRoom | undefined>;
  
  createPlayer(player: InsertPlayer): Promise<Player>;
  getPlayer(id: number): Promise<Player | undefined>;
  getPlayersByRoom(roomId: number): Promise<Player[]>;
  updatePlayerPosition(playerId: number, x: number, y: number): Promise<void>;
  updatePlayerStats(playerId: number, size: number, mass: number, score: number): Promise<void>;
  setPlayerAlive(playerId: number, isAlive: boolean): Promise<void>;
  setPlayerConnected(playerId: number, isConnected: boolean): Promise<void>;
  removePlayer(playerId: number): Promise<void>;
  respawnPlayer(playerId: number, x: number, y: number): Promise<void>;
  
  createFood(food: InsertFood): Promise<Food>;
  getFood(id: number): Promise<Food | undefined>;
  getFoodByRoom(roomId: number): Promise<Food[]>;
  removeFood(foodId: number): Promise<void>;
  spawnRandomFood(roomId: number, count: number): Promise<Food[]>;
  
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getChatMessagesByRoom(roomId: number): Promise<(ChatMessage & { playerUsername: string })[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private gameRooms: Map<number, GameRoom>;
  private players: Map<number, Player>;
  private food: Map<number, Food>;
  private chatMessages: Map<number, ChatMessage>;
  private currentUserId: number;
  private currentRoomId: number;
  private currentPlayerId: number;
  private currentFoodId: number;
  private currentMessageId: number;

  constructor() {
    this.users = new Map();
    this.gameRooms = new Map();
    this.players = new Map();
    this.food = new Map();
    this.chatMessages = new Map();
    this.currentUserId = 1;
    this.currentRoomId = 1;
    this.currentPlayerId = 1;
    this.currentFoodId = 1;
    this.currentMessageId = 1;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async createGameRoom(insertRoom: InsertGameRoom): Promise<GameRoom> {
    const id = this.currentRoomId++;
    const room: GameRoom = { 
      ...insertRoom, 
      id, 
      maxPlayers: insertRoom.maxPlayers || 10,
      isActive: insertRoom.isActive ?? true,
      createdAt: new Date() 
    };
    this.gameRooms.set(id, room);
    return room;
  }

  async getGameRoom(id: number): Promise<GameRoom | undefined> {
    return this.gameRooms.get(id);
  }

  async getGameRoomByCode(code: string): Promise<GameRoom | undefined> {
    return Array.from(this.gameRooms.values()).find(
      (room) => room.code === code,
    );
  }

  async createPlayer(insertPlayer: InsertPlayer): Promise<Player> {
    const id = this.currentPlayerId++;
    const player: Player = { 
      ...insertPlayer, 
      id,
      x: insertPlayer.x || 400,
      y: insertPlayer.y || 300,
      size: insertPlayer.size || 20,
      mass: insertPlayer.mass || 100,
      score: insertPlayer.score || 0,
      isHost: insertPlayer.isHost ?? false,
      isConnected: insertPlayer.isConnected ?? true,
      isAlive: insertPlayer.isAlive ?? true,
    };
    this.players.set(id, player);
    return player;
  }

  async getPlayer(id: number): Promise<Player | undefined> {
    return this.players.get(id);
  }

  async getPlayersByRoom(roomId: number): Promise<Player[]> {
    return Array.from(this.players.values()).filter(
      (player) => player.roomId === roomId && player.isConnected,
    );
  }

  async updatePlayerPosition(playerId: number, x: number, y: number): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      this.players.set(playerId, { ...player, x, y });
    }
  }

  async updatePlayerStats(playerId: number, size: number, mass: number, score: number): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      this.players.set(playerId, { ...player, size, mass, score });
    }
  }

  async setPlayerAlive(playerId: number, isAlive: boolean): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      this.players.set(playerId, { ...player, isAlive });
    }
  }

  async setPlayerConnected(playerId: number, isConnected: boolean): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      this.players.set(playerId, { ...player, isConnected });
    }
  }

  async removePlayer(playerId: number): Promise<void> {
    this.players.delete(playerId);
  }

  async respawnPlayer(playerId: number, x: number, y: number): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      this.players.set(playerId, { 
        ...player, 
        x, 
        y, 
        size: 20, 
        mass: 100, 
        score: 0, 
        isAlive: true 
      });
    }
  }

  async createFood(insertFood: InsertFood): Promise<Food> {
    const id = this.currentFoodId++;
    const food: Food = { 
      ...insertFood, 
      id,
      size: insertFood.size || 5,
      value: insertFood.value || 1,
    };
    this.food.set(id, food);
    return food;
  }

  async getFood(id: number): Promise<Food | undefined> {
    return this.food.get(id);
  }

  async getFoodByRoom(roomId: number): Promise<Food[]> {
    return Array.from(this.food.values()).filter(
      (food) => food.roomId === roomId,
    );
  }

  async removeFood(foodId: number): Promise<void> {
    this.food.delete(foodId);
  }

  async spawnRandomFood(roomId: number, count: number): Promise<Food[]> {
    const foods: Food[] = [];
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];
    
    for (let i = 0; i < count; i++) {
      const food = await this.createFood({
        roomId,
        x: Math.random() * 1200 + 100,
        y: Math.random() * 700 + 100,
        size: Math.random() * 3 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        value: Math.floor(Math.random() * 3) + 1,
      });
      foods.push(food);
    }
    return foods;
  }

  async createChatMessage(insertMessage: InsertChatMessage): Promise<ChatMessage> {
    const id = this.currentMessageId++;
    const message: ChatMessage = { 
      ...insertMessage, 
      id, 
      timestamp: new Date() 
    };
    this.chatMessages.set(id, message);
    return message;
  }

  async getChatMessagesByRoom(roomId: number): Promise<(ChatMessage & { playerUsername: string })[]> {
    const messages = Array.from(this.chatMessages.values())
      .filter((message) => message.roomId === roomId)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    const messagesWithUsernames = [];
    for (const message of messages) {
      const player = this.players.get(message.playerId);
      if (player) {
        messagesWithUsernames.push({
          ...message,
          playerUsername: player.username,
        });
      }
    }
    
    return messagesWithUsernames;
  }
}

export const storage = new MemStorage();
