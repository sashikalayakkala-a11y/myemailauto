import { Router } from "express";
import { randomBytes, createHash } from "crypto";
import { db } from "@workspace/db";
import { apiKeysTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { CreateApiKeyBody, DeleteApiKeyParams } from "@workspace/api-zod";

const router = Router();

// List API keys
router.get("/api-keys", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const keys = await db
      .select({
        id: apiKeysTable.id,
        name: apiKeysTable.name,
        prefix: apiKeysTable.prefix,
        createdAt: apiKeysTable.createdAt,
        lastUsedAt: apiKeysTable.lastUsedAt,
        isActive: apiKeysTable.isActive,
      })
      .from(apiKeysTable)
      .where(eq(apiKeysTable.userId, userId));

    res.json(keys);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list API keys" });
  }
});

// Create API key
router.post("/api-keys", requireAuth, async (req, res) => {
  try {
    const parsed = CreateApiKeyBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }

    const userId = (req as any).userId;
    const rawKey = `ms_${randomBytes(32).toString("hex")}`;
    const prefix = rawKey.slice(0, 12);
    const keyHash = createHash("sha256").update(rawKey).digest("hex");
    const id = randomBytes(16).toString("hex");

    await db.insert(apiKeysTable).values({
      id,
      userId,
      name: parsed.data.name,
      keyHash,
      prefix,
      isActive: true,
    });

    res.status(201).json({
      id,
      name: parsed.data.name,
      key: rawKey,
      prefix,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to create API key" });
  }
});

// Delete / revoke API key
router.delete("/api-keys/:id", requireAuth, async (req, res) => {
  try {
    const parsed = DeleteApiKeyParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid params" });
      return;
    }

    const userId = (req as any).userId;
    await db
      .update(apiKeysTable)
      .set({ isActive: false })
      .where(
        and(
          eq(apiKeysTable.id, parsed.data.id),
          eq(apiKeysTable.userId, userId),
        ),
      );

    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to delete API key" });
  }
});

export default router;
