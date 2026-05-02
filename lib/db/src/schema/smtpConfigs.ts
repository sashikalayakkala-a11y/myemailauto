import { pgTable, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const smtpConfigsTable = pgTable("smtp_configs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  host: text("host").notNull(),
  port: integer("port").notNull(),
  username: text("username").notNull(),
  passwordEncrypted: text("password_encrypted").notNull(),
  fromName: text("from_name").notNull(),
  fromEmail: text("from_email").notNull(),
  secure: boolean("secure").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSmtpConfigSchema = createInsertSchema(smtpConfigsTable).omit({ createdAt: true, updatedAt: true });
export type InsertSmtpConfig = z.infer<typeof insertSmtpConfigSchema>;
export type SmtpConfig = typeof smtpConfigsTable.$inferSelect;
