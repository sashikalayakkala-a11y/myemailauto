import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const suppressionsTable = pgTable("suppressions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email").notNull(),
  reason: text("reason").notNull().default("manual"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Suppression = typeof suppressionsTable.$inferSelect;
