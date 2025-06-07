import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const gameRooms = pgTable("game_rooms", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  maxPlayers: integer("max_players").notNull().default(4),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  roomId: integer("room_id").notNull(),
  color: text("color").notNull(),
  x: integer("x").notNull().default(200),
  y: integer("y").notNull().default(150),
  size: integer("size").notNull().default(20),
  mass: integer("mass").notNull().default(100),
  score: integer("score").notNull().default(0),
  isHost: boolean("is_host").notNull().default(false),
  isConnected: boolean("is_connected").notNull().default(true),
  isAlive: boolean("is_alive").notNull().default(true),
});

export const food = pgTable("food", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").notNull(),
  x: integer("x").notNull(),
  y: integer("y").notNull(),
  size: integer("size").notNull().default(5),
  color: text("color").notNull(),
  value: integer("value").notNull().default(1),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").notNull(),
  playerId: integer("player_id").notNull(),
  message: text("message").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
});

export const insertGameRoomSchema = createInsertSchema(gameRooms).omit({
  id: true,
  createdAt: true,
});

export const insertPlayerSchema = createInsertSchema(players).omit({
  id: true,
});

export const insertFoodSchema = createInsertSchema(food).omit({
  id: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  timestamp: true,
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type GameRoom = typeof gameRooms.$inferSelect;
export type InsertGameRoom = z.infer<typeof insertGameRoomSchema>;

export type Player = typeof players.$inferSelect;
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;

export type Food = typeof food.$inferSelect;
export type InsertFood = z.infer<typeof insertFoodSchema>;

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

// WebSocket message types
export type WebSocketMessage = 
  | { type: 'playerJoined'; player: Player }
  | { type: 'playerLeft'; playerId: number }
  | { type: 'playerMoved'; playerId: number; x: number; y: number }
  | { type: 'playerGrew'; playerId: number; size: number; mass: number; score: number }
  | { type: 'playerDied'; playerId: number; killedBy?: number }
  | { type: 'playerRespawned'; player: Player }
  | { type: 'foodSpawned'; food: Food[] }
  | { type: 'foodEaten'; foodId: number; playerId: number }
  | { type: 'chatMessage'; message: ChatMessage & { playerUsername: string } }
  | { type: 'gameState'; players: Player[]; food: Food[]; room: GameRoom }
  | { type: 'error'; message: string };
