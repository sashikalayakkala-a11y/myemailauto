import { Router } from "express";
import { db } from "@workspace/db";
import { emailsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

// 1x1 transparent GIF
const PIXEL_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

// Open tracking pixel
router.get("/track/open/:emailId", async (req, res) => {
  const { emailId } = req.params;

  res.set({
    "Content-Type": "image/gif",
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    Pragma: "no-cache",
    Expires: "0",
  });
  res.send(PIXEL_GIF);

  // Fire-and-forget: update open tracking
  db.update(emailsTable)
    .set({
      openedAt: sql`COALESCE(${emailsTable.openedAt}, NOW())`,
      openCount: sql`${emailsTable.openCount} + 1`,
    })
    .where(eq(emailsTable.id, emailId))
    .catch(() => {});
});

// Click tracking redirect
router.get("/track/click/:emailId", async (req, res) => {
  const { emailId } = req.params;
  const targetUrl = req.query.url as string;

  if (!targetUrl) {
    res.status(400).send("Missing url");
    return;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(targetUrl);
    new URL(decoded); // validate
  } catch {
    res.status(400).send("Invalid url");
    return;
  }

  res.redirect(302, decoded);

  // Fire-and-forget: increment click count
  db.update(emailsTable)
    .set({ clickCount: sql`${emailsTable.clickCount} + 1` })
    .where(eq(emailsTable.id, emailId))
    .catch(() => {});
});

export default router;
