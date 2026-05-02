import { Router } from "express";
import { randomBytes } from "crypto";
import { db } from "@workspace/db";
import { suppressionsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

router.get("/suppressions", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const suppressions = await db
      .select()
      .from(suppressionsTable)
      .where(eq(suppressionsTable.userId, userId))
      .orderBy(desc(suppressionsTable.createdAt));
    res.json(suppressions.map((s) => ({ id: s.id, email: s.email, reason: s.reason, createdAt: s.createdAt })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list suppressions" });
  }
});

router.post("/suppressions", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { email, reason = "manual" } = req.body;
    if (!email || typeof email !== "string") {
      res.status(400).json({ error: "email is required" });
      return;
    }
    const validReasons = ["bounced", "complained", "unsubscribed", "manual"];
    if (!validReasons.includes(reason)) {
      res.status(400).json({ error: "Invalid reason" });
      return;
    }
    const id = randomBytes(16).toString("hex");
    const createdAt = new Date();
    await db.insert(suppressionsTable).values({ id, userId, email: email.toLowerCase(), reason, createdAt });
    res.status(201).json({ id, email: email.toLowerCase(), reason, createdAt });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to add suppression" });
  }
});

router.delete("/suppressions/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const [existing] = await db
      .select()
      .from(suppressionsTable)
      .where(and(eq(suppressionsTable.id, id), eq(suppressionsTable.userId, userId)))
      .limit(1);
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }
    await db.delete(suppressionsTable).where(eq(suppressionsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to remove suppression" });
  }
});

export default router;
