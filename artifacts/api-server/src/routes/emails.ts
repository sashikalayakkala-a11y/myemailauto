import { Router } from "express";
import { randomBytes, createHash } from "crypto";
import Handlebars from "handlebars";
import { db } from "@workspace/db";
import { apiKeysTable, emailsTable, suppressionsTable, templatesTable } from "@workspace/db";
import { eq, and, desc, count, inArray } from "drizzle-orm";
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

// ── helpers ──────────────────────────────────────────────────────────────────

async function resolveApiKey(rawKey: string) {
  const keyHash = createHash("sha256").update(rawKey).digest("hex");
  const [apiKey] = await db
    .select()
    .from(apiKeysTable)
    .where(and(eq(apiKeysTable.keyHash, keyHash), eq(apiKeysTable.isActive, true)))
    .limit(1);
  return apiKey ?? null;
}

async function isSuppressed(userId: string, email: string): Promise<boolean> {
  const [row] = await db
    .select()
    .from(suppressionsTable)
    .where(and(eq(suppressionsTable.userId, userId), eq(suppressionsTable.email, email.toLowerCase())))
    .limit(1);
  return !!row;
}

async function doSend(
  userId: string,
  apiKeyId: string,
  payload: {
    to: string;
    from?: string | null;
    subject: string;
    html?: string | null;
    text?: string | null;
    replyTo?: string | null;
  },
  host: string | undefined,
): Promise<{ id: string; status: "sent" | "failed" | "suppressed"; message: string }> {
  // Suppression check
  if (await isSuppressed(userId, payload.to)) {
    return { id: "", status: "suppressed", message: `${payload.to} is on the suppression list` };
  }

  const emailId = randomBytes(16).toString("hex");
  const baseUrl = getBaseUrl(host);
  const trackedHtml = payload.html ? injectTracking(payload.html, emailId, baseUrl) : null;

  await db.insert(emailsTable).values({
    id: emailId,
    userId,
    apiKeyId,
    to: payload.to,
    from: payload.from ?? "",
    subject: payload.subject,
    html: trackedHtml ?? null,
    textBody: payload.text ?? null,
    replyTo: payload.replyTo ?? null,
    status: "queued",
  });

  await db.update(apiKeysTable).set({ lastUsedAt: new Date() }).where(eq(apiKeysTable.id, apiKeyId));

  try {
    await sendMail(userId, {
      to: payload.to,
      from: payload.from ?? undefined,
      subject: payload.subject,
      html: trackedHtml ?? undefined,
      text: payload.text ?? undefined,
      replyTo: payload.replyTo ?? undefined,
    });
    await db.update(emailsTable).set({ status: "sent", sentAt: new Date() }).where(eq(emailsTable.id, emailId));
    triggerWebhooks(userId, "email.sent", { id: emailId, to: payload.to, from: payload.from, subject: payload.subject, status: "sent" }).catch(() => {});
    return { id: emailId, status: "sent", message: "Email sent successfully" };
  } catch (sendErr: any) {
    const errMsg = sendErr?.message ?? "Send failed";
    await db.update(emailsTable).set({ status: "failed", errorMessage: errMsg }).where(eq(emailsTable.id, emailId));
    triggerWebhooks(userId, "email.failed", { id: emailId, to: payload.to, from: payload.from, subject: payload.subject, status: "failed", error: errMsg }).catch(() => {});
    return { id: emailId, status: "failed", message: errMsg };
  }
}

// ── List emails (Clerk auth, dashboard) ──────────────────────────────────────
router.get("/emails", requireAuth, async (req, res) => {
  try {
    const parsedQuery = ListEmailsQueryParams.safeParse(req.query);
    const page = parsedQuery.success ? (parsedQuery.data.page ?? 1) : 1;
    const limit = parsedQuery.success ? (parsedQuery.data.limit ?? 20) : 20;
    const statusFilter = parsedQuery.success ? parsedQuery.data.status : undefined;
    const userId = (req as any).userId;

    let query = db.select().from(emailsTable).where(eq(emailsTable.userId, userId)).$dynamic();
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

// ── Send via template (API key auth) — must be before /emails/:id ─────────
router.post("/emails/send-template", async (req, res) => {
  try {
    const headerParsed = SendEmailHeader.safeParse(req.headers);
    if (!headerParsed.success || !headerParsed.data["x-api-key"]) {
      res.status(401).json({ error: "Missing API key" });
      return;
    }
    const apiKey = await resolveApiKey(headerParsed.data["x-api-key"]);
    if (!apiKey) { res.status(401).json({ error: "Invalid API key" }); return; }

    const { templateId, to, from, replyTo, variables = {} } = req.body;
    if (!templateId || !to) {
      res.status(400).json({ error: "templateId and to are required" });
      return;
    }

    const [template] = await db
      .select()
      .from(templatesTable)
      .where(and(eq(templatesTable.id, templateId), eq(templatesTable.userId, apiKey.userId)))
      .limit(1);

    if (!template) { res.status(404).json({ error: "Template not found" }); return; }

    const renderedSubject = Handlebars.compile(template.subject)(variables);
    const renderedHtml = Handlebars.compile(template.htmlBody)(variables);
    const renderedText = template.textBody ? Handlebars.compile(template.textBody)(variables) : undefined;

    const result = await doSend(
      apiKey.userId,
      apiKey.id,
      { to, from: from ?? null, subject: renderedSubject, html: renderedHtml, text: renderedText, replyTo: replyTo ?? null },
      req.headers.host,
    );

    if (result.status === "suppressed") {
      res.status(422).json(result);
      return;
    }
    if (result.status === "failed") {
      res.status(422).json(result);
      return;
    }
    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to send template email" });
  }
});

// ── Batch send (API key auth) ─────────────────────────────────────────────
router.post("/emails/batch", async (req, res) => {
  try {
    const headerParsed = SendEmailHeader.safeParse(req.headers);
    if (!headerParsed.success || !headerParsed.data["x-api-key"]) {
      res.status(401).json({ error: "Missing API key" });
      return;
    }
    const apiKey = await resolveApiKey(headerParsed.data["x-api-key"]);
    if (!apiKey) { res.status(401).json({ error: "Invalid API key" }); return; }

    const { emails } = req.body;
    if (!Array.isArray(emails) || emails.length === 0) {
      res.status(400).json({ error: "emails must be a non-empty array" });
      return;
    }
    if (emails.length > 50) {
      res.status(400).json({ error: "Maximum 50 emails per batch" });
      return;
    }

    const results = await Promise.all(
      emails.map(async (emailPayload: any) => {
        const parsed = SendEmailBody.safeParse(emailPayload);
        if (!parsed.success) {
          return { id: "", status: "failed", message: "Invalid payload: " + JSON.stringify(parsed.error.errors) };
        }
        return doSend(apiKey.userId, apiKey.id, parsed.data, req.headers.host);
      }),
    );

    const sent = results.filter((r) => r.status === "sent").length;
    const failed = results.length - sent;

    res.json({ results, sent, failed });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Batch send failed" });
  }
});

// ── Single send (API key auth) ────────────────────────────────────────────
router.post("/emails", async (req, res) => {
  try {
    const headerParsed = SendEmailHeader.safeParse(req.headers);
    if (!headerParsed.success || !headerParsed.data["x-api-key"]) {
      res.status(401).json({ error: "Missing API key" });
      return;
    }
    const apiKey = await resolveApiKey(headerParsed.data["x-api-key"]);
    if (!apiKey) { res.status(401).json({ error: "Invalid API key" }); return; }

    const parsed = SendEmailBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const { to, from, subject, html, text, replyTo } = parsed.data;
    const result = await doSend(apiKey.userId, apiKey.id, { to, from, subject, html, text, replyTo }, req.headers.host);

    if (result.status === "suppressed") { res.status(422).json(result); return; }
    if (result.status === "failed") { res.status(422).json(result); return; }
    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to send email" });
  }
});

// ── Get single email (Clerk auth) ─────────────────────────────────────────
router.get("/emails/:id", requireAuth, async (req, res) => {
  try {
    const parsed = GetEmailParams.safeParse(req.params);
    if (!parsed.success) { res.status(400).json({ error: "Invalid params" }); return; }

    const userId = (req as any).userId;
    const [email] = await db
      .select()
      .from(emailsTable)
      .where(and(eq(emailsTable.id, parsed.data.id), eq(emailsTable.userId, userId)))
      .limit(1);

    if (!email) { res.status(404).json({ error: "Email not found" }); return; }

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
