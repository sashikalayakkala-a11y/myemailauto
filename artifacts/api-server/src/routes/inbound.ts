import { Router } from "express";
import { randomBytes, createHash } from "crypto";
import { db } from "@workspace/db";
import { apiKeysTable, inboundEmailsTable } from "@workspace/db";
import { eq, and, desc, count } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

// ── Receive inbound email via webhook (API key in header or query param) ─────
// Compatible with: Cloudflare Email Workers, Mailgun inbound, generic POST
router.post("/inbound", async (req, res) => {
  try {
    // Accept API key from header OR query param (Cloudflare Workers can't set custom headers easily)
    const rawKey =
      (req.headers["x-api-key"] as string) ||
      (req.query.apiKey as string) ||
      "";

    if (!rawKey) {
      res.status(401).json({ error: "Missing API key" });
      return;
    }

    const keyHash = createHash("sha256").update(rawKey).digest("hex");
    const [apiKey] = await db
      .select()
      .from(apiKeysTable)
      .where(and(eq(apiKeysTable.keyHash, keyHash), eq(apiKeysTable.isActive, true)))
      .limit(1);

    if (!apiKey) {
      res.status(401).json({ error: "Invalid API key" });
      return;
    }

    // Accept multiple payload shapes:
    // 1. JSON body: { from, to, subject, html, text, headers }
    // 2. Mailgun webhook form fields: sender, recipient, subject, body-html, body-plain, message-headers
    const body = req.body ?? {};

    const fromAddress =
      body.from ?? body.sender ?? body.fromAddress ?? "unknown@unknown";
    const toAddress =
      body.to ?? body.recipient ?? body.toAddress ?? "unknown@unknown";
    const subject =
      body.subject ?? "(no subject)";
    const htmlBody =
      body.html ?? body["body-html"] ?? body.htmlBody ?? null;
    const textBody =
      body.text ?? body["body-plain"] ?? body.textBody ?? null;
    const rawHeaders =
      body.headers ?? body["message-headers"] ?? null;

    const id = randomBytes(16).toString("hex");

    await db.insert(inboundEmailsTable).values({
      id,
      userId: apiKey.userId,
      fromAddress: String(fromAddress).trim(),
      toAddress: String(toAddress).trim(),
      subject: String(subject).trim(),
      htmlBody: htmlBody ? String(htmlBody) : null,
      textBody: textBody ? String(textBody) : null,
      rawHeaders: rawHeaders
        ? typeof rawHeaders === "string"
          ? rawHeaders
          : JSON.stringify(rawHeaders)
        : null,
      isRead: false,
      receivedAt: new Date(),
    });

    res.json({ id, status: "received" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to store inbound email" });
  }
});

// ── List inbound emails (Clerk auth, dashboard) ───────────────────────────────
router.get("/inbound", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const page = parseInt((req.query.page as string) ?? "1", 10) || 1;
    const limit = parseInt((req.query.limit as string) ?? "20", 10) || 20;

    const [totalResult, emails] = await Promise.all([
      db
        .select({ count: count() })
        .from(inboundEmailsTable)
        .where(eq(inboundEmailsTable.userId, userId)),
      db
        .select()
        .from(inboundEmailsTable)
        .where(eq(inboundEmailsTable.userId, userId))
        .orderBy(desc(inboundEmailsTable.receivedAt))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    res.json({
      emails: emails.map((e) => ({
        id: e.id,
        fromAddress: e.fromAddress,
        toAddress: e.toAddress,
        subject: e.subject,
        textBody: e.textBody,
        isRead: e.isRead,
        receivedAt: e.receivedAt,
      })),
      total: totalResult[0]?.count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list inbound emails" });
  }
});

// ── Get single inbound email ──────────────────────────────────────────────────
router.get("/inbound/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const [email] = await db
      .select()
      .from(inboundEmailsTable)
      .where(
        and(
          eq(inboundEmailsTable.id, id),
          eq(inboundEmailsTable.userId, userId),
        ),
      )
      .limit(1);

    if (!email) {
      res.status(404).json({ error: "Email not found" });
      return;
    }

    // Auto-mark as read on open
    if (!email.isRead) {
      await db
        .update(inboundEmailsTable)
        .set({ isRead: true })
        .where(eq(inboundEmailsTable.id, id));
    }

    res.json({
      id: email.id,
      fromAddress: email.fromAddress,
      toAddress: email.toAddress,
      subject: email.subject,
      htmlBody: email.htmlBody,
      textBody: email.textBody,
      rawHeaders: email.rawHeaders,
      isRead: true,
      receivedAt: email.receivedAt,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get email" });
  }
});

// ── Mark as read/unread ───────────────────────────────────────────────────────
router.patch("/inbound/:id/read", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const isRead = req.body.isRead !== false;

    const [existing] = await db
      .select()
      .from(inboundEmailsTable)
      .where(
        and(
          eq(inboundEmailsTable.id, id),
          eq(inboundEmailsTable.userId, userId),
        ),
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Email not found" });
      return;
    }

    await db
      .update(inboundEmailsTable)
      .set({ isRead })
      .where(eq(inboundEmailsTable.id, id));

    res.json({ id, isRead });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to update read status" });
  }
});

// ── Delete inbound email ──────────────────────────────────────────────────────
router.delete("/inbound/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const [existing] = await db
      .select()
      .from(inboundEmailsTable)
      .where(
        and(
          eq(inboundEmailsTable.id, id),
          eq(inboundEmailsTable.userId, userId),
        ),
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Email not found" });
      return;
    }

    await db
      .delete(inboundEmailsTable)
      .where(eq(inboundEmailsTable.id, id));

    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to delete email" });
  }
});

export default router;
