# MailSend — Setup & How It Works

MailSend is a self-hosted email platform — think Resend + Formspree + SendGrid, all running in your own environment. It gives you a dashboard for managing everything and a REST API for sending emails from your apps.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Environment Variables](#environment-variables)
4. [First-Time Setup](#first-time-setup)
5. [Running the App](#running-the-app)
6. [How Authentication Works](#how-authentication-works)
7. [How Sending Email Works](#how-sending-email-works)
8. [Features Walkthrough](#features-walkthrough)
9. [API Reference](#api-reference)
10. [Open & Click Tracking](#open--click-tracking)
11. [Inbound Email (Receiving)](#inbound-email-receiving)
12. [Webhooks](#webhooks)
13. [Security](#security)
14. [Database Schema](#database-schema)
15. [Development Notes](#development-notes)

---

## Architecture Overview

```
Browser / API client
       │
       ▼
 Shared reverse proxy (port 80)
       │
       ├─► /api/*  →  Express 5 API Server  (port 8080)
       │                    │
       │                    ├─ Drizzle ORM → PostgreSQL
       │                    ├─ Nodemailer  → Your SMTP server
       │                    ├─ Clerk       → Auth verification
       │                    └─ Handlebars  → Template rendering
       │
       └─► /*      →  React + Vite frontend
```

**Packages (pnpm monorepo)**

| Path | Role |
|---|---|
| `artifacts/api-server` | Express 5 REST API |
| `artifacts/mailsend` | React + Vite dashboard UI |
| `lib/db` | Drizzle ORM schema + migrations |
| `lib/api-spec` | OpenAPI 3.1 spec (source of truth) |
| `lib/api-client-react` | Generated React Query hooks |
| `lib/api-zod` | Generated Zod validation schemas |

---

## Prerequisites

- **Node.js** 20+ and **pnpm** 9+
- **PostgreSQL** database (Replit provides one automatically via `DATABASE_URL`)
- A **Clerk** account for authentication — [clerk.com](https://clerk.com) (free tier works)
- An **SMTP server** to actually send emails (Gmail, Mailgun, Brevo, AWS SES, Postmark, or any provider)

---

## Environment Variables

Create these in your environment (Replit: use the Secrets tool, never a `.env` file in the repo):

### API Server (`artifacts/api-server`)

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `CLERK_SECRET_KEY` | Yes | From Clerk dashboard → API Keys |
| `CLERK_PUBLISHABLE_KEY` | Yes | From Clerk dashboard → API Keys |
| `SESSION_SECRET` | Yes | Any long random string (32+ chars) |
| `PORT` | Auto-set | Port the API server listens on (Replit sets this) |

### Frontend (`artifacts/mailsend`)

| Variable | Required | Description |
|---|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | Yes | Same publishable key as above |
| `VITE_CLERK_PROXY_URL` | Yes | Set to your app's base URL + `/api/clerk` e.g. `https://yourapp.replit.app/api/clerk` |

### How to get Clerk keys

1. Go to [clerk.com](https://clerk.com) → Create application
2. Choose your sign-in methods (email, Google, GitHub, etc.)
3. Go to **Configure → API Keys**
4. Copy **Publishable key** (starts with `pk_`) and **Secret key** (starts with `sk_`)

---

## First-Time Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Push the database schema

This creates all tables in your PostgreSQL database:

```bash
pnpm --filter @workspace/db run push
```

Tables created: `api_keys`, `emails`, `forms`, `form_submissions`, `smtp_configs`, `webhooks`, `webhook_deliveries`, `templates`, `suppressions`, `inbound_emails`

### 3. (Optional) Regenerate API types

Only needed if you edit `lib/api-spec/openapi.yaml`:

```bash
pnpm --filter @workspace/api-spec run codegen
```

### 4. Start the services

On Replit, the workflows start automatically. To restart them manually:

```bash
# API server
pnpm --filter @workspace/api-server run dev

# Frontend
pnpm --filter @workspace/mailsend run dev
```

### 5. Sign up and configure SMTP

1. Open the app, click **Sign Up**
2. Go to **SMTP Config** in the sidebar
3. Enter your SMTP credentials (host, port, username, password, sender name + email)
4. Go to **API Keys** and create your first key — save it, it's only shown once
5. You're ready to send

---

## Running the App

| Service | URL (Replit dev) | URL (published) |
|---|---|---|
| Dashboard | `localhost:80/` | `https://yourapp.replit.app/` |
| API | `localhost:80/api/` | `https://yourapp.replit.app/api/` |
| Health check | `localhost:80/api/healthz` | `.../api/healthz` |

---

## How Authentication Works

MailSend uses **two separate auth systems** for two different audiences:

### Dashboard (Clerk)

The React frontend uses [Clerk](https://clerk.com) for user accounts. Every user who signs up gets their own isolated data — their own API keys, SMTP config, emails, forms, etc. No data is shared between users.

Clerk issues a session JWT that is automatically attached to every API request made by the dashboard. The API server verifies it using `@clerk/express`.

### API / Programmatic Access (API Keys)

When you want to send email from your own application, you use an **API key** — not your Clerk session. API keys look like:

```
ms_live_a1b2c3d4e5f6...
```

- Keys are **hashed with SHA-256** before storing — the raw key is never saved in the database
- Once created, a key is shown exactly once — copy it immediately
- Keys can be revoked from the dashboard at any time
- Pass the key as a header: `Authorization: Bearer ms_live_...`

---

## How Sending Email Works

```
Your app
  │
  └─ POST /api/emails  {to, subject, html, ...}
       + Authorization: Bearer ms_live_...
              │
              ▼
       1. Validate API key (hash lookup)
       2. Check suppression list
       3. Inject open/click tracking into HTML
       4. Store email record (status: queued)
       5. Send via Nodemailer → your SMTP server
       6. Update record (status: sent / failed)
       7. Fire webhooks (email.sent / email.failed)
              │
              ▼
       Response: { id, status, message }
```

### SMTP Configuration

SMTP credentials are stored **per user** in the `smtp_configs` table. The password is base64-encoded at rest (upgrade to AES-GCM for production hardening). Each user configures their own SMTP provider — this means different users can use different mail providers.

Supported providers (anything that speaks SMTP): Gmail, Brevo, Mailgun SMTP, AWS SES SMTP, Postmark, Sendgrid SMTP, self-hosted Postfix, etc.

---

## Features Walkthrough

### Dashboard

Aggregate stats and charts for your account:
- **Emails sent today**, **open rate**, **click rate**, **failed count**
- **30-day volume chart** — toggleable lines for Sent, Opens, Clicks, Failed
- **Recent activity feed** — last 10 email events

### Emails

List and inspect every email sent through your account. Each record shows status, timestamps, open count, and click count. Click an email to see the full detail view.

### Templates (Handlebars)

Create reusable email templates using [Handlebars](https://handlebarsjs.com/) syntax:

```handlebars
<h1>Hello, {{name}}!</h1>
<p>Your order #{{orderId}} has shipped.</p>
```

Send a template by name via `POST /api/emails/send-template` with a `variables` object — the server compiles the template and sends the rendered HTML.

### Forms

Generate a form endpoint with a unique token. Embed the HTML `<form>` on any website and submissions are captured and stored. No server-side code needed on your site.

```html
<form action="https://yourapp.replit.app/api/f/YOUR_TOKEN" method="POST">
  <input type="email" name="email" required />
  <textarea name="message"></textarea>
  <button type="submit">Send</button>
</form>
```

The form submission endpoint (`POST /api/f/:token`) is public — no API key needed.

### Inbox (Inbound Email)

Receive inbound emails via webhook. Configure your email provider to POST to:

```
POST /api/inbound?apiKey=ms_live_...
```

Or use the `x-api-key` header instead of the query param (useful when you control the headers).

**Supported formats:**
- **Mailgun** — set as your Mailgun inbound route webhook URL
- **Cloudflare Email Workers** — forward to the endpoint from a Worker
- **Generic JSON** — any system that can POST `{ from, to, subject, text, html }`

Received emails appear in the **Inbox** page. Clicking an email marks it as read automatically.

### Suppressions

Maintain a list of email addresses that should never receive email (bounces, unsubscribes, complaints). Before every send, the suppression list is checked — suppressed addresses are skipped silently and a `suppressed` status is returned.

Add addresses manually via the dashboard or `POST /api/suppressions`.

### API Keys

Create and manage programmatic access keys. Each key:
- Has a human-readable **name** for identification
- Shows a **prefix** (e.g. `ms_live_a1b2`) so you can identify which key was used without exposing the full value
- Records **last used at** timestamp
- Can be individually revoked

### SMTP Config

Your outbound mail server credentials. One configuration per user account. Fields:
- **Host** — SMTP hostname (e.g. `smtp.gmail.com`)
- **Port** — typically `587` (STARTTLS) or `465` (SSL)
- **Secure** — enable for port 465, disable for 587
- **Username / Password** — your SMTP credentials
- **From Name / From Email** — the sender identity on all outgoing mail

### Webhooks

Get notified when emails are sent or fail. Create a webhook endpoint URL and choose which events to receive (`email.sent`, `email.failed`). Each webhook gets a **signing secret** (`whsec_...`) — use it to verify POST payloads in your app.

View the **delivery history** for each webhook to debug failed deliveries.

### DNS Checker

Verify your domain's email authentication records are correctly set up:
- **SPF** — confirms your server is allowed to send for your domain
- **DKIM** — checks the public key record for a given selector
- **DMARC** — confirms your policy record exists

Enter your domain name and optional DKIM selector to run all three checks at once.

---

## API Reference

All API endpoints are under `/api`. Programmatic endpoints require `Authorization: Bearer ms_live_...`. Dashboard endpoints require a Clerk session.

### Sending

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/emails` | API key | Send a single email |
| `POST` | `/api/emails/batch` | API key | Send up to 100 emails in one call |
| `POST` | `/api/emails/send-template` | API key | Send using a saved Handlebars template |
| `GET` | `/api/emails` | Clerk | List sent emails |
| `GET` | `/api/emails/:id` | Clerk | Get email detail |

**Send a single email:**
```bash
curl -X POST https://yourapp.replit.app/api/emails \
  -H "Authorization: Bearer ms_live_..." \
  -H "Content-Type: application/json" \
  -d '{
    "to": "user@example.com",
    "subject": "Hello!",
    "html": "<h1>Hi there</h1>",
    "text": "Hi there"
  }'
```

**Send with a template:**
```bash
curl -X POST https://yourapp.replit.app/api/emails/send-template \
  -H "Authorization: Bearer ms_live_..." \
  -H "Content-Type: application/json" \
  -d '{
    "to": "user@example.com",
    "templateName": "welcome",
    "variables": { "name": "Alice", "plan": "Pro" }
  }'
```

**Batch send:**
```bash
curl -X POST https://yourapp.replit.app/api/emails/batch \
  -H "Authorization: Bearer ms_live_..." \
  -H "Content-Type: application/json" \
  -d '{
    "emails": [
      { "to": "a@example.com", "subject": "Hi A", "html": "<p>Hello A</p>" },
      { "to": "b@example.com", "subject": "Hi B", "html": "<p>Hello B</p>" }
    ]
  }'
```

### Other Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/healthz` | None | Health check |
| `GET` | `/api/dns-check?domain=&dkimSelector=` | Clerk | Run SPF/DKIM/DMARC checks |
| `POST` | `/api/inbound` | API key | Receive inbound email webhook |
| `GET` | `/api/inbound` | Clerk | List received emails |
| `GET` | `/api/inbound/:id` | Clerk | Get received email (auto-marks read) |
| `PATCH` | `/api/inbound/:id/read` | Clerk | Mark read/unread |
| `DELETE` | `/api/inbound/:id` | Clerk | Delete received email |
| `GET` | `/api/templates` | Clerk | List templates |
| `POST` | `/api/templates` | Clerk | Create template |
| `GET` | `/api/templates/:id` | Clerk | Get template |
| `PUT` | `/api/templates/:id` | Clerk | Update template |
| `DELETE` | `/api/templates/:id` | Clerk | Delete template |
| `GET` | `/api/suppressions` | Clerk | List suppressed addresses |
| `POST` | `/api/suppressions` | Clerk | Add to suppression list |
| `DELETE` | `/api/suppressions/:id` | Clerk | Remove from list |
| `GET` | `/api/forms` | Clerk | List form endpoints |
| `POST` | `/api/forms` | Clerk | Create form endpoint |
| `DELETE` | `/api/forms/:id` | Clerk | Delete form endpoint |
| `GET` | `/api/forms/:id/submissions` | Clerk | List submissions for a form |
| `POST` | `/api/f/:token` | None | Submit a form (public) |
| `GET` | `/api/webhooks` | Clerk | List webhooks |
| `POST` | `/api/webhooks` | Clerk | Create webhook |
| `DELETE` | `/api/webhooks/:id` | Clerk | Delete webhook |
| `GET` | `/api/webhooks/:id/deliveries` | Clerk | View delivery history |
| `GET` | `/api/api-keys` | Clerk | List API keys |
| `POST` | `/api/api-keys` | Clerk | Create API key |
| `DELETE` | `/api/api-keys/:id` | Clerk | Revoke API key |
| `GET` | `/api/smtp` | Clerk | Get SMTP config |
| `POST` | `/api/smtp` | Clerk | Save SMTP config |
| `DELETE` | `/api/smtp` | Clerk | Remove SMTP config |
| `GET` | `/api/dashboard/stats` | Clerk | Aggregate stats |
| `GET` | `/api/dashboard/volume` | Clerk | 30-day send volume + opens + clicks |
| `GET` | `/api/dashboard/activity` | Clerk | Recent activity feed |

---

## Open & Click Tracking

When you send an email with HTML content, MailSend automatically injects tracking into the body before delivery:

**Open tracking** — a 1×1 transparent GIF pixel is appended to the email body:
```html
<img src="https://yourapp.replit.app/api/track/open/EMAIL_ID" width="1" height="1" />
```

When the recipient's email client loads images, the pixel request hits the server, which:
1. Responds immediately with the GIF (no delay for the recipient)
2. Increments `open_count` and sets `opened_at` on the email record (fire-and-forget)

**Click tracking** — every link in the HTML is rewritten to pass through a redirect:
```
https://yourapp.replit.app/api/track/click/EMAIL_ID?url=https%3A%2F%2Foriginal-url.com
```

When clicked, the server redirects to the original URL and increments `click_count`.

Both open rate and click rate are displayed on the Dashboard and in individual email detail views.

> **Note:** Open tracking requires the recipient's email client to load remote images. Many clients block this by default (e.g. Apple Mail privacy protection). Reported open rates are a lower bound.

---

## Inbound Email (Receiving)

To receive email into your MailSend inbox, you need an external service to forward inbound mail as a webhook POST. MailSend does not handle raw SMTP connections directly.

### Option 1: Mailgun Inbound Routing

1. In Mailgun → **Receiving** → create a route
2. Set the action to **Forward** → `https://yourapp.replit.app/api/inbound?apiKey=ms_live_...`
3. MailSend auto-detects the Mailgun payload format

### Option 2: Cloudflare Email Workers

1. Set up a Cloudflare Email Worker for your domain
2. In the Worker, parse the email and POST to `/api/inbound`:
```js
await fetch("https://yourapp.replit.app/api/inbound", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": "ms_live_..."
  },
  body: JSON.stringify({ from, to, subject, text, html })
});
```

### Option 3: Generic JSON Webhook

Any service that can POST JSON can forward email to MailSend:
```json
{
  "from": "sender@example.com",
  "to": "you@yourdomain.com",
  "subject": "Hello",
  "text": "Plain text body",
  "html": "<p>HTML body</p>"
}
```

---

## Webhooks

Webhooks let your application react to email events in real time.

### Creating a webhook

1. Go to **Webhooks** in the dashboard
2. Enter your endpoint URL (must be publicly reachable)
3. Select events: `email.sent` and/or `email.failed`
4. Save — copy the **signing secret** shown once on creation

### Payload format

```json
{
  "event": "email.sent",
  "emailId": "abc123",
  "to": "user@example.com",
  "subject": "Hello!",
  "status": "sent",
  "timestamp": "2026-05-02T10:00:00.000Z"
}
```

### Verifying the signature

Each delivery includes an `x-mailsend-signature` header. Verify it in your endpoint:

```js
const crypto = require("crypto");

function verifyWebhook(payload, signature, secret) {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expected, "hex")
  );
}
```

---

## Security

| Layer | Implementation |
|---|---|
| HTTP headers | `helmet` — sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, etc. |
| Rate limiting | `express-rate-limit` — 120 requests/min globally, stricter limit on send endpoints |
| CORS | Credentials-enabled CORS, origin mirroring |
| Auth | Clerk JWTs for dashboard; SHA-256 hashed API keys for programmatic access |
| Suppression | Pre-send check on every email — suppressed addresses are never sent to |
| Webhook verification | HMAC-SHA256 signatures on every webhook delivery |
| Password storage | SMTP passwords base64-encoded at rest (upgrade to AES-GCM for production) |

---

## Database Schema

| Table | Purpose |
|---|---|
| `api_keys` | Programmatic access keys (hashed) |
| `emails` | All sent email records with tracking data |
| `forms` | Form endpoint definitions |
| `form_submissions` | Captured form submissions |
| `smtp_configs` | Per-user SMTP credentials |
| `webhooks` | Registered webhook endpoints |
| `webhook_deliveries` | Delivery attempt log for each webhook event |
| `templates` | Handlebars email templates |
| `suppressions` | Blocked email addresses |
| `inbound_emails` | Received emails from inbound webhook |

---

## Development Notes

### Monorepo commands

```bash
# Full typecheck (all packages)
pnpm run typecheck

# Typecheck libs only (faster for lib changes)
pnpm run typecheck:libs

# Push DB schema changes
pnpm --filter @workspace/db run push

# Regenerate API client after editing openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# Install a package in a specific workspace
pnpm --filter @workspace/api-server add express
```

### Adding a new API endpoint

1. Edit `lib/api-spec/openapi.yaml` — add the path, method, request/response schemas
2. Run codegen: `pnpm --filter @workspace/api-spec run codegen`
3. Add the route handler in `artifacts/api-server/src/routes/`
4. Register the router in `artifacts/api-server/src/app.ts`
5. Use the generated React Query hook in the frontend

### After running codegen

The frontend may show transient Vite HMR errors ("Failed to reload") — this is normal because orval clears the output folder mid-run. Restart the frontend workflow to clear them.

### TypeScript note — Express v5 params

Express v5 types `req.params` values as `string | string[]`. When passing a param to Drizzle's `eq()`, always cast it:

```ts
const id = String(req.params.id); // not const { id } = req.params
```
