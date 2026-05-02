import { Router } from "express";
import { randomBytes } from "crypto";
import { createHash } from "crypto";
import { db } from "@workspace/db";
import { apiKeysTable, emailsTable } from "@workspace/db";
import { eq, and, desc, count } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { sendMail } from "../lib/mailer";
import { triggerWebhooks } from "../lib/webhooks";
import { injectTracking, getBaseUrl } from "../lib/injectTracking";
import {
  ListEmailsQueryParams,
  SendEmailBody,
  SendEmailHeader,
  GetEmailParams,
} from "@workspace/api-zod";

const router = Router();

// List emails (dashboard view)
router.get("/emails", requireAuth, async (req, res) => {
  try {
    const parsedQuery = ListEmailsQueryParams.safeParse(req.query);
    const page = parsedQuery.success ? (parsedQuery.data.page ?? 1) : 1;
    const limit = parsedQuery.success ? (parsedQuery.data.limit ?? 20) : 20;
    const statusFilter = parsedQuery.success ? parsedQuery.data.status : undefined;

    const userId = (req as any).userId;

    let query = db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.userId, userId))
      .$dynamic();

    if (statusFilter) {
      query = query.where(and(eq(emailsTable.userId, userId), eq(emailsTable.status, statusFilter)));
    }

    const [totalResult, emails] = await Promise.all([
      db.select({ count: count() }).from(emailsTable).where(eq(emailsTable.userId, userId)),
      db
        .select()
        .from(emailsTable)
        .where(eq(emailsTable.userId, userId))
        .orderBy(desc(emailsTable.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    res.json({
      emails: emails.map((e) => ({
        id: e.id,
        to: e.to,
        from: e.from,
        subject: e.subject,
        status: e.status,
        errorMessage: e.errorMessage,
        createdAt: e.createdAt,
        sentAt: e.sentAt,
        openedAt: e.openedAt,
        openCount: e.openCount,
        clickCount: e.clickCount,
      })),
      total: totalResult[0]?.count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list emails" });
  }
});

// Send email (API key auth)
router.post("/emails", async (req, res) => {
  try {
    const headerParsed = SendEmailHeader.safeParse(req.headers);
    if (!headerParsed.success || !headerParsed.data["x-api-key"]) {
      res.status(401).json({ error: "Missing API key" });
      return;
    }

    const apiKeyRaw = headerParsed.data["x-api-key"];
    const keyHash = createHash("sha256").update(apiKeyRaw).digest("hex");

    const [apiKey] = await db
      .select()
      .from(apiKeysTable)
      .where(and(eq(apiKeysTable.keyHash, keyHash), eq(apiKeysTable.isActive, true)))
      .limit(1);

    if (!apiKey) {
      res.status(401).json({ error: "Invalid API key" });
      return;
    }

    const parsed = SendEmailBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const emailId = randomBytes(16).toString("hex");
    const { to, from, subject, html, text, replyTo } = parsed.data;

    // Inject open/click tracking into HTML
    const baseUrl = getBaseUrl(req.headers.host);
    const trackedHtml = html ? injectTracking(html, emailId, baseUrl) : null;

    // Save as queued
    await db.insert(emailsTable).values({
      id: emailId,
      userId: apiKey.userId,
      apiKeyId: apiKey.id,
      to,
      from: from ?? "",
      subject,
      html: trackedHtml ?? null,
      textBody: text ?? null,
      replyTo: replyTo ?? null,
      status: "queued",
    });

    // Update last used
    await db
      .update(apiKeysTable)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeysTable.id, apiKey.id));

    // Attempt send
    try {
      await sendMail(apiKey.userId, { to, from, subject, html: trackedHtml ?? undefined, text, replyTo });
      await db
        .update(emailsTable)
        .set({ status: "sent", sentAt: new Date() })
        .where(eq(emailsTable.id, emailId));
      triggerWebhooks(apiKey.userId, "email.sent", {
        id: emailId,
        to,
        from,
        subject,
        status: "sent",
      }).catch(() => {});
      res.json({ id: emailId, status: "sent", message: "Email sent successfully" });
    } catch (sendErr: any) {
      await db
        .update(emailsTable)
        .set({ status: "failed", errorMessage: sendErr?.message ?? "Send failed" })
        .where(eq(emailsTable.id, emailId));
      triggerWebhooks(apiKey.userId, "email.failed", {
        id: emailId,
        to,
        from,
        subject,
        status: "failed",
        error: sendErr?.message ?? "Send failed",
      }).catch(() => {});
      res.status(422).json({ id: emailId, status: "failed", message: sendErr?.message ?? "Send failed" });
    }
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to send email" });
  }
});

// Get single email
router.get("/emails/:id", requireAuth, async (req, res) => {
  try {
    const parsed = GetEmailParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid params" });
      return;
    }

    const userId = (req as any).userId;
    const [email] = await db
      .select()
      .from(emailsTable)
      .where(and(eq(emailsTable.id, parsed.data.id), eq(emailsTable.userId, userId)))
      .limit(1);

    if (!email) {
      res.status(404).json({ error: "Email not found" });
      return;
    }

    res.json({
      id: email.id,
      to: email.to,
      from: email.from,
      subject: email.subject,
      status: email.status,
      errorMessage: email.errorMessage,
      createdAt: email.createdAt,
      sentAt: email.sentAt,
      openedAt: email.openedAt,
      openCount: email.openCount,
      clickCount: email.clickCount,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get email" });
  }
});

export default router;
