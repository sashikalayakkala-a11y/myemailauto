import { Router } from "express";
import { randomBytes } from "crypto";
import { db } from "@workspace/db";
import { smtpConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { encryptPassword, sendMail } from "../lib/mailer";
import { UpsertSmtpConfigBody, TestSmtpConfigBody } from "@workspace/api-zod";

const router = Router();

// Get SMTP config (password masked)
router.get("/smtp", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const [config] = await db
      .select()
      .from(smtpConfigsTable)
      .where(eq(smtpConfigsTable.userId, userId))
      .limit(1);

    if (!config) {
      res.json({
        host: "",
        port: 587,
        username: "",
        fromName: "",
        fromEmail: "",
        secure: false,
        isConfigured: false,
      });
      return;
    }

    res.json({
      host: config.host,
      port: config.port,
      username: config.username,
      fromName: config.fromName,
      fromEmail: config.fromEmail,
      secure: config.secure,
      isConfigured: true,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get SMTP config" });
  }
});

// Upsert SMTP config
router.put("/smtp", requireAuth, async (req, res) => {
  try {
    const parsed = UpsertSmtpConfigBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const userId = (req as any).userId;
    const { host, port, username, password, fromName, fromEmail, secure } = parsed.data;
    const passwordEncrypted = encryptPassword(password);

    const [existing] = await db
      .select({ id: smtpConfigsTable.id })
      .from(smtpConfigsTable)
      .where(eq(smtpConfigsTable.userId, userId))
      .limit(1);

    if (existing) {
      await db
        .update(smtpConfigsTable)
        .set({ host, port, username, passwordEncrypted, fromName, fromEmail, secure, updatedAt: new Date() })
        .where(eq(smtpConfigsTable.userId, userId));
    } else {
      await db.insert(smtpConfigsTable).values({
        id: randomBytes(16).toString("hex"),
        userId,
        host,
        port,
        username,
        passwordEncrypted,
        fromName,
        fromEmail,
        secure,
      });
    }

    res.json({ host, port, username, fromName, fromEmail, secure, isConfigured: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to save SMTP config" });
  }
});

// Test SMTP config
router.post("/smtp/test", requireAuth, async (req, res) => {
  try {
    const parsed = TestSmtpConfigBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const userId = (req as any).userId;

    try {
      await sendMail(userId, {
        to: parsed.data.sendTo,
        subject: "MailSend SMTP Test",
        html: "<h1>It works!</h1><p>Your SMTP configuration is working correctly.</p>",
        text: "It works! Your SMTP configuration is working correctly.",
      });
      res.json({ success: true, message: "Test email sent successfully" });
    } catch (err: any) {
      res.json({ success: false, message: err?.message ?? "Failed to send test email" });
    }
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to test SMTP" });
  }
});

export default router;
