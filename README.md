# Showroom

All-in-one CRM for car salespeople: pipeline, email, calendar, deal-document uploads, and TurboPass income verification in a single app.

## Features

- **CRM pipeline** — drag-and-drop kanban across New Lead → Working → Test Drive → Negotiation → Deal Pending → Sold/Lost, with vehicle interest, trade-in, budget, and credit tier per customer.
- **Email** — per-customer threads, quick templates (test drive, doc request, follow-up, TurboPass invite). Sends for real over SMTP when configured; otherwise logged to the thread.
- **Calendar** — week view for test drives, deliveries, F&I appointments, and follow-ups, linked to customers.
- **File vault** — drag-and-drop uploader per customer for licenses, insurance, paystubs, bank statements, and credit apps (auto-classified by filename), with in-app viewing and download.
- **TurboPass verification** — order Banking, PayStub, Employment, Identity, Residence, and Insurance reports via the TurboPass Partner API (`app.turbopasspoi.com/api/v2`), with a webhook receiver for real-time status updates and a full mock mode for demos.
- **Inventory (DMS)** — vehicle stock list with stock numbers, VINs, cost/asking price, front-end gross, and in-stock / reserved / sold / incoming status that stays in sync with deals automatically.
- **Deals (DMS)** — deal jackets with selling price, down, trade, term, APR, and a live monthly-payment calculation; status flows from structuring through funded, reserving and releasing vehicles as it moves.
- **Lender desk** — lender book with portal links, contact emails, and program requirements (minimum verified monthly income, minimum down + trade percentage, maximum term).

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

## TurboPass ↔ Lender workflow

Deals desk is gated on verified income so you never submit a lender a deal the customer can't support:

1. On a deal, pick an active lender and hit **Submit with TurboPass**. Showroom checks:
   - the customer has a **completed TurboPass report** (no report, no submission),
   - **verified monthly income** from the report result is at or above the lender's minimum,
   - **down payment + trade value** covers the lender's minimum percentage of the selling price,
   - the term doesn't exceed the lender's maximum.
2. A passing check logs the submission with the TurboPass report ID, income source, and verified amount, and moves the deal to **Pending Lender** (reserving the vehicle).
3. Record the lender's answer from the deal page: **Approved**, **Stips** (conditions requested), **Declined** (deal returns to structuring), or **Funded** — funding marks the vehicle **Sold** and the customer's stage **Sold**.
4. Manage lenders (requirements, portals, active flag) on the **Lenders** page; submissions there surface on the customer's Deals tab too.

Add lenders in **Lenders → Add Lender**, or edit requirements inline. Five sample lenders (Westlake, Credit Acceptance, Santander, Ally, GM Financial) are seeded with example requirements.

## Email (SMTP)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (see `.env.example`) to send real emails. Without SMTP, sends are recorded in the thread with a "logged only" status.

## Tech

Next.js 14 (App Router) · TypeScript · Tailwind CSS · SQLite (better-sqlite3, zero-config local storage) · nodemailer

- Data lives in `./data/crm.db`; uploaded documents in `./uploads/` (both gitignored).
- API routes under `app/api/*` cover customers, emails, appointments, files, TurboPass reports/webhook, vehicles, deals, lender submissions, lenders, settings, and dashboard stats.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start dev server on :3000 |
| `npm run build` | Production build |
| `npm start` | Run production build |
| `npm run lint` | ESLint |
