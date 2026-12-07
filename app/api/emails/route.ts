import { db, type AppointmentRow, type CustomerRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { getTemplate, renderTemplate } from "@/lib/email-templates";
import { dealershipName, sendAndLogEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const customerId = new URL(req.url).searchParams.get("customer_id");
  const rows = (
    customerId
      ? db.prepare("SELECT * FROM emails WHERE customer_id = ? ORDER BY created_at ASC").all(Number(customerId))
      : db.prepare("SELECT * FROM emails ORDER BY created_at DESC LIMIT 200").all()
  ) as unknown[];
  return ok({ emails: rows });
}

type SendBody = {
  customer_id?: number;
  subject?: string;
  body?: string;
  template?: string;
  appointment_id?: number;
};

export async function POST(req: Request) {
  const body = await readJson<SendBody>(req);
  const customer = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(Number(body.customer_id)) as CustomerRow | undefined;
  if (!customer) return fail("Customer not found", 404);

  let subject = body.subject ?? "";
  let text = body.body ?? "";

  if (body.template) {
    const template = getTemplate(body.template);
    if (!template) return fail("Unknown template");
    const appointment = body.appointment_id
      ? (db.prepare("SELECT * FROM appointments WHERE id = ?").get(Number(body.appointment_id)) as
          | AppointmentRow
          | undefined)
      : null;
    const rendered = renderTemplate({
      customer,
      template,
      appointment: appointment ?? null,
      dealership: dealershipName(),
    });
    subject = rendered.subject;
    text = rendered.body;
  }

  if (!subject.trim() || !text.trim()) return fail("subject and body (or template) are required");

  try {
    const { status } = await sendAndLogEmail(customer, subject, text);
    return ok({ sent: true, status }, 201);
  } catch (err) {
    return fail(`Send failed: ${(err as Error).message}`, 502);
  }
}
