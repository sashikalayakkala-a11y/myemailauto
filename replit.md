# MailSend — Self-Hosted Email Platform

## Overview

pnpm workspace monorepo using TypeScript. A full self-hosted email sending platform (like Resend + Formspree).

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- **Build**: esbuild (CJS bundle)
- **Auth**: Clerk (Replit integration)
- **Email**: Nodemailer (user-configured SMTP)
- **Security**: helmet (security headers), express-rate-limit (120 sends/min/IP)
- **Templates**: Handlebars rendering

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec (always restart mailsend workflow after)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Implemented Features (Full Blueprint)

### Core Email Platform
- **SMTP Configuration** — per-user SMTP relay config stored encrypted
- **Email Sending API** — `POST /api/emails` with API key auth
- **Email Templates** — Handlebars templates, CRUD dashboard, `POST /api/emails/send-template`
- **Batch Sending** — `POST /api/emails/batch` (up to 50 emails per call)
- **Email Logs** — full audit trail with status, timestamps
- **Open/Click Tracking** — tracking pixel + link rewriting, engagement stats on email detail

### Deliverability
- **Suppression List** — automatic blocking of bounced/unsubscribed addresses
- **DNS Health Checker** — SPF, DKIM, DMARC validation for any domain

### Forms (Formspree Clone)
- **Form Endpoints** — `POST /api/forms/:formId` receives HTML form submissions
- **Domain Allowlisting** — per-form CORS domain control
- **Form Dashboard** — manage endpoints, view submission logs

### Developer Features
- **API Key Management** — generate/revoke SHA-256-hashed keys
- **Webhooks** — HMAC-signed HTTP callbacks on email.sent / email.failed events with delivery history

### Security
- **Helmet.js** — security headers on all responses
- **Rate Limiting** — 120 send requests/min/IP on email endpoints
- **API Key Hashing** — SHA-256, never stored in plaintext

## Database Tables

- `api_keys` — user API keys (hashed)
- `emails` — email log with tracking fields
- `forms` — form endpoint definitions
- `form_submissions` — form submission log
- `smtp_configs` — per-user SMTP credentials (encrypted)
- `webhooks` — webhook endpoint registrations
- `webhook_deliveries` — webhook delivery history
- `templates` — Handlebars email templates
- `suppressions` — suppressed email addresses

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/emails | API key | Send single email |
| POST | /api/emails/send-template | API key | Send via template with variables |
| POST | /api/emails/batch | API key | Send up to 50 emails at once |
| GET | /api/emails | Clerk | List email logs |
| GET | /api/emails/:id | Clerk | Get email details + tracking |
| GET/POST | /api/templates | Clerk | List/create templates |
| GET/PUT/DELETE | /api/templates/:id | Clerk | Get/update/delete template |
| GET/POST | /api/suppressions | Clerk | List/add suppressions |
| DELETE | /api/suppressions/:id | Clerk | Remove suppression |
| GET | /api/dns-check?domain= | Clerk | Check SPF/DKIM/DMARC |
| GET/POST | /api/forms | Clerk | List/create form endpoints |
| POST | /api/forms/:formId | Public | Receive form submission |
| GET/POST | /api/webhooks | Clerk | List/create webhooks |
| GET | /api/track/open/:emailId | Public | Tracking pixel |
| GET | /api/track/click/:emailId | Public | Click redirect + tracking |

## Artifacts

- `artifacts/mailsend` — React+Vite dashboard (port from PORT env)
- `artifacts/api-server` — Express API server (port 8080, proxied at /api)
