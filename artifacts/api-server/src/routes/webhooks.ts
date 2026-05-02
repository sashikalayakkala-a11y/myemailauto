import { Router } from "express";
import { randomBytes } from "crypto";
import { db } from "@workspace/db";
import { webhooksTable, webhookDeliveriesTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

// List webhooks
router.get("/webhooks", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const webhooks = await db
      .select()
      .from(webhooksTable)
      .where(eq(webhooksTable.userId, userId))
      .orderBy(desc(webhooksTable.createdAt));

    res.json(
      webhooks.map((w) => ({
        id: w.id,
        url: w.url,
        events: w.events,
        isActive: w.isActive,
        createdAt: w.createdAt,
      })),
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list webhooks" });
  }
});

// Create webhook
router.post("/webhooks", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { url, events } = req.body;

    if (!url || typeof url !== "string") {
      res.status(400).json({ error: "url is required" });
      return;
    }
    if (!Array.isArray(events) || events.length === 0) {
      res.status(400).json({ error: "events must be a non-empty array" });
      return;
    }

    const validEvents = ["email.sent", "email.failed"];
    const invalid = events.filter((e: string) => !validEvents.includes(e));
    if (invalid.length > 0) {
      res.status(400).json({ error: `Invalid events: ${invalid.join(", ")}` });
      return;
    }

    const id = randomBytes(16).toString("hex");
    const secret = "whsec_" + randomBytes(24).toString("hex");

    await db.insert(webhooksTable).values({
      id,
      userId,
      url,
      events,
      secret,
      isActive: true,
    });

    res.status(201).json({ id, url, events, secret, isActive: true, createdAt: new Date() });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to create webhook" });
  }
});

// Delete webhook
router.delete("/webhooks/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);

    const [existing] = await db
      .select()
      .from(webhooksTable)
      .where(and(eq(webhooksTable.id, id), eq(webhooksTable.userId, userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Webhook not found" });
      return;
    }

    await db.delete(webhooksTable).where(eq(webhooksTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to delete webhook" });
  }
});

// List deliveries for a webhook
router.get("/webhooks/:id/deliveries", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const limit = Math.min(Number(req.query.limit) || 20, 100);

    const [webhook] = await db
      .select()
      .from(webhooksTable)
      .where(and(eq(webhooksTable.id, id), eq(webhooksTable.userId, userId)))
      .limit(1);

    if (!webhook) {
      res.status(404).json({ error: "Webhook not found" });
      return;
    }

    const deliveries = await db
      .select()
      .from(webhookDeliveriesTable)
      .where(eq(webhookDeliveriesTable.webhookId, id))
      .orderBy(desc(webhookDeliveriesTable.createdAt))
      .limit(limit);

    res.json(
      deliveries.map((d) => ({
        id: d.id,
        webhookId: d.webhookId,
        event: d.event,
        status: d.status,
        responseCode: d.responseCode,
        responseBody: d.responseBody,
        createdAt: d.createdAt,
      })),
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list deliveries" });
  }
});

export default router;
