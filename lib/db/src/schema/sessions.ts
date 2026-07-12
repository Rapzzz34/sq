import { pgTable, varchar, json, timestamp } from "drizzle-orm/pg-core";

// Session table for connect-pg-simple
export const sessionsTable = pgTable("session", {
  sid: varchar("sid").primaryKey(),
  sess: json("sess").notNull(),
  expire: timestamp("expire", { precision: 6 }).notNull(),
});

export type Session = typeof sessionsTable.$inferSelect;
