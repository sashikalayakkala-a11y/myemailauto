import { Router } from "express";
import { promises as dns } from "dns";
import { requireAuth } from "../lib/auth";

const router = Router();

async function checkSpf(domain: string): Promise<{ valid: boolean; record: string | null; detail: string }> {
  try {
    const records = await dns.resolveTxt(domain);
    const spfRecord = records.flat().find((r) => r.startsWith("v=spf1"));
    if (!spfRecord) {
      return { valid: false, record: null, detail: "No SPF record found. Add a TXT record: v=spf1 include:yoursmtp.com ~all" };
    }
    return { valid: true, record: spfRecord, detail: "SPF record found and valid." };
  } catch {
    return { valid: false, record: null, detail: "DNS lookup failed — domain may not exist or DNS is unreachable." };
  }
}

async function checkDmarc(domain: string): Promise<{ valid: boolean; record: string | null; detail: string }> {
  try {
    const records = await dns.resolveTxt(`_dmarc.${domain}`);
    const dmarcRecord = records.flat().find((r) => r.startsWith("v=DMARC1"));
    if (!dmarcRecord) {
      return { valid: false, record: null, detail: "No DMARC record found. Add TXT at _dmarc: v=DMARC1; p=none; rua=mailto:admin@yourdomain.com" };
    }
    return { valid: true, record: dmarcRecord, detail: "DMARC record found." };
  } catch {
    return { valid: false, record: null, detail: "No DMARC record found at _dmarc." + domain };
  }
}

async function checkDkim(domain: string, selector: string): Promise<{ valid: boolean; record: string | null; detail: string }> {
  try {
    const records = await dns.resolveTxt(`${selector}._domainkey.${domain}`);
    const dkimRecord = records.flat().find((r) => r.includes("v=DKIM1") || r.includes("p="));
    if (!dkimRecord) {
      return { valid: false, record: null, detail: `DKIM selector '${selector}' found but record looks invalid.` };
    }
    return { valid: true, record: dkimRecord.slice(0, 80) + (dkimRecord.length > 80 ? "..." : ""), detail: `DKIM record found for selector '${selector}'.` };
  } catch {
    return { valid: false, record: null, detail: `No DKIM record found at ${selector}._domainkey.${domain}. Generate a keypair and add the public key as a TXT record.` };
  }
}

router.get("/dns-check", requireAuth, async (req, res) => {
  try {
    const domain = (req.query.domain as string)?.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
    const dkimSelector = (req.query.dkimSelector as string) || "mail";

    if (!domain) {
      res.status(400).json({ error: "domain query parameter is required" });
      return;
    }

    const [spf, dmarc, dkim] = await Promise.all([
      checkSpf(domain),
      checkDmarc(domain),
      checkDkim(domain, dkimSelector),
    ]);

    const score = [spf.valid, dmarc.valid, dkim.valid].filter(Boolean).length;

    res.json({ domain, spf, dkim, dmarc, overallScore: score });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "DNS check failed" });
  }
});

export default router;
