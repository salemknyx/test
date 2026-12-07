# Showroom

All-in-one CRM for car salespeople: pipeline, email, calendar, deal-document uploads, and TurboPass income verification in a single app.

## Features

- **CRM pipeline** — drag-and-drop kanban across New Lead → Working → Test Drive → Negotiation → Deal Pending → Sold/Lost, with vehicle interest, trade-in, budget, and credit tier per customer.
- **Email** — per-customer threads, quick templates (test drive, doc request, follow-up, TurboPass invite). Sends for real over SMTP when configured; otherwise logged to the thread.
- **Calendar** — week view for test drives, deliveries, F&I appointments, and follow-ups, linked to customers.
- **File vault** — drag-and-drop uploader per customer for licenses, insurance, paystubs, bank statements, and credit apps (auto-classified by filename), with in-app viewing and download.
- **TurboPass verification** — order Banking, PayStub, Employment, Identity, Residence, and Insurance reports via the TurboPass Partner API (`app.turbopasspoi.com/api/v2`), with a webhook receiver for real-time status updates and a full mock mode for demos.

## Quick start

```bash
npm install
cp .env.example .env   # optional: add TurboPass token + SMTP
npm run dev
```

Open http://localhost:3000 — the app seeds sample customers, emails, and appointments on first run.

## TurboPass connection

1. Leave `TURBOPASS_ACCESS_TOKEN` empty to run in **mock mode**: report orders simulate the full customer journey (invitation → working → submitted → completed) and you can force-complete a report to see the result view.
2. To go **live**: get a partner personal access token and organization UUID from TurboPass, then either set them in `.env` or paste them in **Settings → TurboPass Partner API** and use "Save & verify connection".
3. Set `TURBOPASS_WEBHOOK_URL` to your public deployment's `https://<host>/api/turbopass/webhook` so report status changes push into Showroom automatically.

Ordered reports appear on the customer page, the TurboPass hub, and the dashboard "in flight" list.

## Email (SMTP)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (see `.env.example`) to send real emails. Without SMTP, sends are recorded in the thread with a "logged only" status.

## Tech

Next.js 14 (App Router) · TypeScript · Tailwind CSS · SQLite (better-sqlite3, zero-config local storage) · nodemailer

- Data lives in `./data/crm.db`; uploaded documents in `./uploads/` (both gitignored).
- API routes under `app/api/*` cover customers, emails, appointments, files, TurboPass reports/webhook, settings, and dashboard stats.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start dev server on :3000 |
| `npm run build` | Production build |
| `npm start` | Run production build |
| `npm run lint` | ESLint |
