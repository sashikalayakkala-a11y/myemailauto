import { pgTable, text, boolean, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const formsTable = pgTable("forms", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  token: text("token").notNull().unique(),
  forwardTo: text("forward_to").notNull(),
  submissionCount: integer("submission_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const formSubmissionsTable = pgTable("form_submissions", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull(),
  data: jsonb("data").notNull(),
  emailSentTo: text("email_sent_to").notNull(),
  submittedAt: timestamp("submitted_at").notNull().defaultNow(),
});

export const insertFormSchema = createInsertSchema(formsTable).omit({ createdAt: true });
export type InsertForm = z.infer<typeof insertFormSchema>;
export type Form = typeof formsTable.$inferSelect;

export const insertFormSubmissionSchema = createInsertSchema(formSubmissionsTable).omit({ submittedAt: true });
export type InsertFormSubmission = z.infer<typeof insertFormSubmissionSchema>;
export type FormSubmission = typeof formSubmissionsTable.$inferSelect;
