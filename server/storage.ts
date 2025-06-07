import { users, gameRooms, players, chatMessages, type User, type InsertUser, type GameRoom, type InsertGameRoom, type Player, type InsertPlayer, type ChatMessage, type InsertChatMessage } from "@shared/schema";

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
  updatePlayerScore(playerId: number, score: number): Promise<void>;
  setPlayerConnected(playerId: number, isConnected: boolean): Promise<void>;
  removePlayer(playerId: number): Promise<void>;
  
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getChatMessagesByRoom(roomId: number): Promise<(ChatMessage & { playerUsername: string })[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private gameRooms: Map<number, GameRoom>;
  private players: Map<number, Player>;
  private chatMessages: Map<number, ChatMessage>;
  private currentUserId: number;
  private currentRoomId: number;
  private currentPlayerId: number;
  private currentMessageId: number;

  constructor() {
    this.users = new Map();
    this.gameRooms = new Map();
    this.players = new Map();
    this.chatMessages = new Map();
    this.currentUserId = 1;
    this.currentRoomId = 1;
    this.currentPlayerId = 1;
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
    const player: Player = { ...insertPlayer, id };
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

  async updatePlayerScore(playerId: number, score: number): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      this.players.set(playerId, { ...player, score });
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
