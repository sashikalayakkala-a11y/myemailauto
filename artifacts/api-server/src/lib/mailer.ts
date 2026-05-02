import nodemailer from "nodemailer";
import { db } from "@workspace/db";
import { smtpConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

function decryptPassword(encrypted: string): string {
  // Simple reversible encoding — swap to a real cipher in production
  return Buffer.from(encrypted, "base64").toString("utf8");
}

export function encryptPassword(password: string): string {
  return Buffer.from(password, "utf8").toString("base64");
}

export async function getTransporter(userId: string) {
  const [config] = await db
    .select()
    .from(smtpConfigsTable)
    .where(eq(smtpConfigsTable.userId, userId))
    .limit(1);

  if (!config) return null;

  return {
    transporter: nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.username,
        pass: decryptPassword(config.passwordEncrypted),
      },
    }),
    config,
  };
}

export interface SendOptions {
  to: string;
  from?: string;
  fromName?: string;
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
}

export async function sendMail(userId: string, opts: SendOptions) {
  const result = await getTransporter(userId);
  if (!result) throw new Error("SMTP not configured");

  const { transporter, config } = result;
  const fromAddress = opts.from
    ? opts.from
    : `${config.fromName} <${config.fromEmail}>`;

  await transporter.sendMail({
    from: fromAddress,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    replyTo: opts.replyTo,
  });
}
