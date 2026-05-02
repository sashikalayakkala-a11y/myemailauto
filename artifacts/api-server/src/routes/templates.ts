import { Router } from "express";
import { randomBytes } from "crypto";
import { db } from "@workspace/db";
import { templatesTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

router.get("/templates", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const templates = await db
      .select()
      .from(templatesTable)
      .where(eq(templatesTable.userId, userId))
      .orderBy(desc(templatesTable.updatedAt));
    res.json(
      templates.map((t) => ({
        id: t.id,
        name: t.name,
        subject: t.subject,
        htmlBody: t.htmlBody,
        textBody: t.textBody,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      })),
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list templates" });
  }
});

router.post("/templates", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { name, subject, htmlBody, textBody } = req.body;
    if (!name || !subject || !htmlBody) {
      res.status(400).json({ error: "name, subject, and htmlBody are required" });
      return;
    }
    const id = randomBytes(16).toString("hex");
    const now = new Date();
    await db.insert(templatesTable).values({ id, userId, name, subject, htmlBody, textBody: textBody ?? null, createdAt: now, updatedAt: now });
    res.status(201).json({ id, name, subject, htmlBody, textBody: textBody ?? null, createdAt: now, updatedAt: now });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to create template" });
  }
});

router.get("/templates/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const [t] = await db
      .select()
      .from(templatesTable)
      .where(and(eq(templatesTable.id, id), eq(templatesTable.userId, userId)))
      .limit(1);
    if (!t) { res.status(404).json({ error: "Template not found" }); return; }
    res.json({ id: t.id, name: t.name, subject: t.subject, htmlBody: t.htmlBody, textBody: t.textBody, createdAt: t.createdAt, updatedAt: t.updatedAt });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get template" });
  }
});

router.put("/templates/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const [existing] = await db
      .select()
      .from(templatesTable)
      .where(and(eq(templatesTable.id, id), eq(templatesTable.userId, userId)))
      .limit(1);
    if (!existing) { res.status(404).json({ error: "Template not found" }); return; }

    const { name, subject, htmlBody, textBody } = req.body;
    const updates: Partial<typeof existing> = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (subject !== undefined) updates.subject = subject;
    if (htmlBody !== undefined) updates.htmlBody = htmlBody;
    if (textBody !== undefined) updates.textBody = textBody;

    await db.update(templatesTable).set(updates).where(eq(templatesTable.id, id));
    const [updated] = await db.select().from(templatesTable).where(eq(templatesTable.id, id)).limit(1);
    res.json({ id: updated.id, name: updated.name, subject: updated.subject, htmlBody: updated.htmlBody, textBody: updated.textBody, createdAt: updated.createdAt, updatedAt: updated.updatedAt });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to update template" });
  }
});

router.delete("/templates/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = String(req.params.id);
    const [existing] = await db
      .select()
      .from(templatesTable)
      .where(and(eq(templatesTable.id, id), eq(templatesTable.userId, userId)))
      .limit(1);
    if (!existing) { res.status(404).json({ error: "Template not found" }); return; }
    await db.delete(templatesTable).where(eq(templatesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to delete template" });
  }
});

export default router;
