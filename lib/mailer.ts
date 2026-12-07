import { db, getSetting, logActivity, type CustomerRow } from "./db";

export async function sendAndLogEmail(
  customer: CustomerRow,
  subject: string,
  body: string
): Promise<{ status: string }> {
  const host = getSetting("SMTP_HOST");
  let status = "sent (no SMTP configured - logged only)";

  if (host) {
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
      text: body,
    });
    status = "sent";
  }

  db.prepare(
    "INSERT INTO emails (customer_id, direction, subject, body, status) VALUES (?, 'out', ?, ?, ?)"
  ).run(customer.id, subject, body, status);
  logActivity(customer.id, "email", `Email sent: ${subject}`);
  return { status };
}

export function dealershipName(): string {
  return getSetting("DEALERSHIP_NAME") || "Showroom Motors";
}
