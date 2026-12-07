import { db, getSetting, logActivity, type CustomerRow, type EmailRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const customerId = new URL(req.url).searchParams.get("customer_id");
  const rows = (
    customerId
      ? db.prepare("SELECT * FROM emails WHERE customer_id = ? ORDER BY created_at ASC").all(Number(customerId))
      : db.prepare("SELECT * FROM emails ORDER BY created_at DESC LIMIT 200").all()
  ) as EmailRow[];
  return ok({ emails: rows });
}

const TEMPLATES: Record<string, { subject: string; body: (first: string) => string }> = {
  test_drive: {
    subject: "Your test drive is ready to schedule",
    body: (first) =>
      `Hi ${first},\n\nWhen would you like to come in for your test drive? I can have the keys ready and the paperwork started ahead of time so it only takes a few minutes.\n\nBest,`,
  },
  docs: {
    subject: "Documents needed to move forward",
    body: (first) =>
      `Hi ${first},\n\nTo keep your deal moving, could you upload your driver's license, proof of insurance, and a recent paystub? You can drop them straight into the app and I'll take it from there.\n\nBest,`,
  },
  follow_up: {
    subject: "Following up on your visit",
    body: (first) =>
      `Hi ${first},\n\nJust checking in after your visit. Any questions I can answer while the vehicle is still available?\n\nBest,`,
  },
  turbopass_invite: {
    subject: "Verify your income with TurboPass",
    body: (first) =>
      `Hi ${first},\n\nGreat news - instead of hunting down paystubs or bank statements, you can verify your income in about 5 minutes with TurboPass. I've sent you a secure invite; just follow the link on your phone.\n\nBest,`,
  },
};

export async function POST(req: Request) {
  const body = await readJson<{
    customer_id?: number;
    subject?: string;
    body?: string;
    template?: string;
  }>(req);

  const customer = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(Number(body.customer_id)) as CustomerRow | undefined;
  if (!customer) return fail("Customer not found", 404);

  let subject = body.subject ?? "";
  let text = body.body ?? "";
  if (!subject && body.template) {
    const tpl = TEMPLATES[body.template];
    if (!tpl) return fail("Unknown template");
    subject = tpl.subject;
    text = tpl.body(customer.first_name);
  }
  if (!subject || !text) return fail("subject and body (or template) are required");

  let status = "logged";
  const host = getSetting("SMTP_HOST");
  if (host) {
    try {
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.createTransport({
        host,
        port: Number(getSetting("SMTP_PORT") || 587),
        secure: Number(getSetting("SMTP_PORT")) === 465,
        auth: {
          user: getSetting("SMTP_USER"),
          pass: getSetting("SMTP_PASS"),
        },
      });
      await transport.sendMail({
        from: getSetting("SMTP_FROM"),
        to: customer.email,
        subject,
        text,
      });
      status = "sent";
    } catch (err) {
      return fail(`SMTP send failed: ${(err as Error).message}`, 502);
    }
  } else {
    status = "sent (no SMTP configured - logged only)";
  }

  db.prepare(
    "INSERT INTO emails (customer_id, direction, subject, body, status) VALUES (?, 'out', ?, ?, ?)"
  ).run(customer.id, subject, text, status);
  logActivity(customer.id, "email", `Email sent: ${subject}`);
  return ok({ sent: true, status }, 201);
}
