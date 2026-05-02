import { Router } from "express";
import { randomBytes } from "crypto";
import { db } from "@workspace/db";
import { formsTable, formSubmissionsTable } from "@workspace/db";
import { eq, and, desc, count, sql } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { sendMail } from "../lib/mailer";
import {
  CreateFormBody,
  GetFormParams,
  DeleteFormParams,
  ListFormSubmissionsParams,
  ListFormSubmissionsQueryParams,
  SubmitFormParams,
} from "@workspace/api-zod";

const router = Router();

// List forms
router.get("/forms", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const forms = await db
      .select()
      .from(formsTable)
      .where(eq(formsTable.userId, userId))
      .orderBy(desc(formsTable.createdAt));

    res.json(
      forms.map((f) => ({
        id: f.id,
        name: f.name,
        token: f.token,
        forwardTo: f.forwardTo,
        submissionCount: f.submissionCount,
        isActive: f.isActive,
        createdAt: f.createdAt,
      })),
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list forms" });
  }
});

// Create form
router.post("/forms", requireAuth, async (req, res) => {
  try {
    const parsed = CreateFormBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const userId = (req as any).userId;
    const id = randomBytes(16).toString("hex");
    const token = randomBytes(20).toString("hex");

    const [form] = await db
      .insert(formsTable)
      .values({
        id,
        userId,
        name: parsed.data.name,
        token,
        forwardTo: parsed.data.forwardTo,
        submissionCount: 0,
        isActive: true,
      })
      .returning();

    res.status(201).json({
      id: form.id,
      name: form.name,
      token: form.token,
      forwardTo: form.forwardTo,
      submissionCount: form.submissionCount,
      isActive: form.isActive,
      createdAt: form.createdAt,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to create form" });
  }
});

// Get form
router.get("/forms/:id", requireAuth, async (req, res) => {
  try {
    const parsed = GetFormParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid params" });
      return;
    }

    const userId = (req as any).userId;
    const [form] = await db
      .select()
      .from(formsTable)
      .where(and(eq(formsTable.id, parsed.data.id), eq(formsTable.userId, userId)))
      .limit(1);

    if (!form) {
      res.status(404).json({ error: "Form not found" });
      return;
    }

    res.json({
      id: form.id,
      name: form.name,
      token: form.token,
      forwardTo: form.forwardTo,
      submissionCount: form.submissionCount,
      isActive: form.isActive,
      createdAt: form.createdAt,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get form" });
  }
});

// Delete form
router.delete("/forms/:id", requireAuth, async (req, res) => {
  try {
    const parsed = DeleteFormParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid params" });
      return;
    }

    const userId = (req as any).userId;
    await db
      .delete(formsTable)
      .where(and(eq(formsTable.id, parsed.data.id), eq(formsTable.userId, userId)));

    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to delete form" });
  }
});

// List form submissions
router.get("/forms/:id/submissions", requireAuth, async (req, res) => {
  try {
    const paramsParsed = ListFormSubmissionsParams.safeParse(req.params);
    if (!paramsParsed.success) {
      res.status(400).json({ error: "Invalid params" });
      return;
    }

    const queryParsed = ListFormSubmissionsQueryParams.safeParse(req.query);
    const page = queryParsed.success ? (queryParsed.data.page ?? 1) : 1;
    const limit = queryParsed.success ? (queryParsed.data.limit ?? 20) : 20;

    const userId = (req as any).userId;

    // Verify ownership
    const [form] = await db
      .select({ id: formsTable.id })
      .from(formsTable)
      .where(and(eq(formsTable.id, paramsParsed.data.id), eq(formsTable.userId, userId)))
      .limit(1);

    if (!form) {
      res.status(404).json({ error: "Form not found" });
      return;
    }

    const [totalResult, submissions] = await Promise.all([
      db
        .select({ count: count() })
        .from(formSubmissionsTable)
        .where(eq(formSubmissionsTable.formId, form.id)),
      db
        .select()
        .from(formSubmissionsTable)
        .where(eq(formSubmissionsTable.formId, form.id))
        .orderBy(desc(formSubmissionsTable.submittedAt))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    res.json({
      submissions: submissions.map((s) => ({
        id: s.id,
        formId: s.formId,
        data: s.data,
        submittedAt: s.submittedAt,
        emailSentTo: s.emailSentTo,
      })),
      total: totalResult[0]?.count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to list submissions" });
  }
});

// Public form submission endpoint (like Formspree)
router.post("/f/:token", async (req, res) => {
  try {
    const parsed = SubmitFormParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: "Invalid token" });
      return;
    }

    const [form] = await db
      .select()
      .from(formsTable)
      .where(and(eq(formsTable.token, parsed.data.token), eq(formsTable.isActive, true)))
      .limit(1);

    if (!form) {
      res.status(404).json({ success: false, message: "Form not found" });
      return;
    }

    const data = req.body;
    const submissionId = randomBytes(16).toString("hex");

    // Build email content
    const fields = Object.entries(data)
      .map(([k, v]) => `<tr><td><strong>${k}</strong></td><td>${v}</td></tr>`)
      .join("");
    const html = `<h2>New submission from ${form.name}</h2><table>${fields}</table>`;
    const text = Object.entries(data)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");

    try {
      await sendMail(form.userId, {
        to: form.forwardTo,
        subject: `New form submission: ${form.name}`,
        html,
        text,
      });
    } catch (_) {
      // Don't fail submission if email fails
    }

    await db.insert(formSubmissionsTable).values({
      id: submissionId,
      formId: form.id,
      data,
      emailSentTo: form.forwardTo,
    });

    await db
      .update(formsTable)
      .set({ submissionCount: sql`${formsTable.submissionCount} + 1` })
      .where(eq(formsTable.id, form.id));

    res.json({ success: true, message: "Submission received" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ success: false, message: "Internal error" });
  }
});

export default router;
