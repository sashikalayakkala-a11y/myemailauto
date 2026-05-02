import { Router } from "express";
import { db } from "@workspace/db";
import { apiKeysTable, emailsTable, formsTable, formSubmissionsTable, smtpConfigsTable } from "@workspace/db";
import { eq, gte, count, and, sql, sum } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { GetRecentActivityQueryParams } from "@workspace/api-zod";

const router = Router();

// Dashboard stats
router.get("/dashboard/stats", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalEmails,
      emailsToday,
      failedEmails,
      totalForms,
      totalKeys,
      smtpConfig,
      openClickAgg,
    ] = await Promise.all([
      db.select({ cnt: count() }).from(emailsTable).where(eq(emailsTable.userId, userId)),
      db.select({ cnt: count() }).from(emailsTable).where(and(eq(emailsTable.userId, userId), gte(emailsTable.createdAt, today))),
      db.select({ cnt: count() }).from(emailsTable).where(and(eq(emailsTable.userId, userId), eq(emailsTable.status, "failed"))),
      db.select({ cnt: count() }).from(formsTable).where(eq(formsTable.userId, userId)),
      db.select({ cnt: count() }).from(apiKeysTable).where(and(eq(apiKeysTable.userId, userId), eq(apiKeysTable.isActive, true))),
      db.select({ id: smtpConfigsTable.id }).from(smtpConfigsTable).where(eq(smtpConfigsTable.userId, userId)).limit(1),
      db.select({
        totalOpens: sum(emailsTable.openCount),
        totalClicks: sum(emailsTable.clickCount),
        sentCount: count(),
      }).from(emailsTable).where(and(eq(emailsTable.userId, userId), eq(emailsTable.status, "sent"))),
    ]);

    const submissionsResult = await db.execute(sql`
      SELECT COUNT(*) as cnt FROM form_submissions
      WHERE form_id IN (SELECT id FROM forms WHERE user_id = ${userId})
    `);
    const totalSubmissions = Number((submissionsResult.rows[0] as any)?.cnt ?? 0);

    const totalSent = Number(openClickAgg[0]?.sentCount ?? 0);
    const totalOpens = Number(openClickAgg[0]?.totalOpens ?? 0);
    const totalClicks = Number(openClickAgg[0]?.totalClicks ?? 0);
    const openRate = totalSent > 0 ? Math.round((totalOpens / totalSent) * 1000) / 10 : 0;
    const clickRate = totalSent > 0 ? Math.round((totalClicks / totalSent) * 1000) / 10 : 0;

    res.json({
      totalEmailsSent: Number(totalEmails[0]?.cnt ?? 0),
      emailsSentToday: Number(emailsToday[0]?.cnt ?? 0),
      emailsFailed: Number(failedEmails[0]?.cnt ?? 0),
      totalForms: Number(totalForms[0]?.cnt ?? 0),
      totalFormSubmissions: totalSubmissions,
      totalApiKeys: Number(totalKeys[0]?.cnt ?? 0),
      smtpConfigured: smtpConfig.length > 0,
      totalOpens,
      totalClicks,
      openRate,
      clickRate,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get stats" });
  }
});

// Recent activity
router.get("/dashboard/activity", requireAuth, async (req, res) => {
  try {
    const parsed = GetRecentActivityQueryParams.safeParse(req.query);
    const limit = parsed.success ? (parsed.data.limit ?? 10) : 10;
    const userId = (req as any).userId;

    const emails = await db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.userId, userId))
      .orderBy(sql`${emailsTable.createdAt} DESC`)
      .limit(limit);

    const activity = emails.map((e) => ({
      id: e.id,
      type: e.status === "failed" ? "email_failed" : "email_sent",
      description: `Email to ${e.to}: "${e.subject}"`,
      createdAt: e.createdAt,
      metadata: { to: e.to, subject: e.subject, status: e.status },
    }));

    res.json(activity);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get activity" });
  }
});

// Email volume (last 30 days) — includes opens and clicks
router.get("/dashboard/volume", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;

    const rows = await db.execute(sql`
      SELECT
        DATE(created_at) as date,
        COUNT(*) FILTER (WHERE status = 'sent') as sent,
        COUNT(*) FILTER (WHERE status = 'failed') as failed,
        COALESCE(SUM(open_count), 0) as opens,
        COALESCE(SUM(click_count), 0) as clicks
      FROM emails
      WHERE user_id = ${userId}
        AND created_at >= NOW() - INTERVAL '30 days'
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    const data = (rows.rows as any[]).map((r) => ({
      date: String(r.date),
      sent: Number(r.sent),
      failed: Number(r.failed),
      opens: Number(r.opens),
      clicks: Number(r.clicks),
    }));

    res.json(data);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to get volume" });
  }
});

export default router;
