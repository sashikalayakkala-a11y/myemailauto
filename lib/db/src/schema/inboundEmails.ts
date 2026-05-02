import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";

export const inboundEmailsTable = pgTable("inbound_emails", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  fromAddress: text("from_address").notNull(),
  toAddress: text("to_address").notNull(),
  subject: text("subject").notNull().default("(no subject)"),
  htmlBody: text("html_body"),
  textBody: text("text_body"),
  rawHeaders: text("raw_headers"),
  isRead: boolean("is_read").notNull().default(false),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
});

export type InboundEmail = typeof inboundEmailsTable.$inferSelect;
