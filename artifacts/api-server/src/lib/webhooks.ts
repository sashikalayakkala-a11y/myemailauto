import { createHmac, randomBytes } from "crypto";
import { db } from "@workspace/db";
import { webhooksTable, webhookDeliveriesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "./logger";

export type WebhookEvent = "email.sent" | "email.failed";

export interface WebhookPayload {
  event: WebhookEvent;
  createdAt: string;
  data: Record<string, unknown>;
}

function signPayload(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

async function deliverWebhook(
  webhook: { id: string; url: string; secret: string },
  event: WebhookEvent,
  payload: WebhookPayload,
): Promise<void> {
  const deliveryId = randomBytes(16).toString("hex");
  const body = JSON.stringify(payload);
  const signature = signPayload(webhook.secret, body);

  let status = "failed";
  let responseCode: number | null = null;
  let responseBody: string | null = null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const response = await fetch(webhook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-MailSend-Signature": signature,
        "X-MailSend-Event": event,
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    responseCode = response.status;
    responseBody = await response.text().catch(() => null);
    if (response.ok) status = "success";
  } catch (err: any) {
    responseBody = err?.message ?? "Request failed";
    logger.warn({ webhookId: webhook.id, url: webhook.url, err }, "Webhook delivery failed");
  }

  await db.insert(webhookDeliveriesTable).values({
    id: deliveryId,
    webhookId: webhook.id,
    event,
    payload,
    status,
    responseCode,
    responseBody,
  });
}

export async function triggerWebhooks(
  userId: string,
  event: WebhookEvent,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    const webhooks = await db
      .select()
      .from(webhooksTable)
      .where(and(eq(webhooksTable.userId, userId), eq(webhooksTable.isActive, true)));

    const matching = webhooks.filter((w) => (w.events as string[]).includes(event));
    if (matching.length === 0) return;

    const payload: WebhookPayload = {
      event,
      createdAt: new Date().toISOString(),
      data,
    };

    await Promise.allSettled(matching.map((w) => deliverWebhook(w, event, payload)));
  } catch (err) {
    logger.error({ err }, "Error triggering webhooks");
  }
}
