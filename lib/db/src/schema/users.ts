import { pgTable, serial, text, varchar, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const roleEnum = pgEnum("role", [
  "guest",
  "pending",
  "member",
  "moderator",
  "admin",
  "owner",
]);

export const statusEnum = pgEnum("status", [
  "pending",
  "active",
  "banned",
  "suspended",
  "rejected",
]);

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 20 }).unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  tiktokUrl: text("tiktok_url").notNull(),
  tiktokUsername: varchar("tiktok_username", { length: 100 }),
  characterName: text("character_name").notNull(),
  characterNormalized: text("character_normalized").unique().notNull(),
  role: roleEnum("role").notNull().default("pending"),
  status: statusEnum("status").notNull().default("pending"),
  bannedAt: timestamp("banned_at"),
  bannedReason: text("banned_reason"),
  suspendedUntil: timestamp("suspended_until"),
  suspendedReason: text("suspended_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
export type UserRole = "guest" | "pending" | "member" | "moderator" | "admin" | "owner";
export type UserStatus = "pending" | "active" | "banned" | "suspended" | "rejected";
