import { db, logActivity, type AppointmentRow, type CustomerRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { getTemplate, renderTemplate } from "@/lib/email-templates";
import { dealershipName, sendAndLogEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  let rows: AppointmentRow[];
  if (from && to) {
    rows = db
      .prepare(
        "SELECT * FROM appointments WHERE starts_at >= ? AND starts_at <= ? ORDER BY starts_at ASC"
      )
      .all(from, to) as AppointmentRow[];
  } else {
    rows = db.prepare("SELECT * FROM appointments ORDER BY starts_at ASC").all() as AppointmentRow[];
  }
  return ok({ appointments: rows });
}

type NewAppt = {
  customer_id?: number | null;
  title?: string;
  type?: string;
  starts_at?: string;
  ends_at?: string;
  location?: string;
  notes?: string;
  send_confirmation?: boolean;
};

const CONFIRMATION_TEMPLATE_BY_TYPE: Record<string, string> = {
  test_drive: "appt_test_drive_confirm",
  delivery: "appt_delivery_confirm",
  f_i: "appt_delivery_confirm",
};

export async function POST(req: Request) {
  const body = await readJson<NewAppt>(req);
  if (!body.title || !body.starts_at || !body.ends_at) {
    return fail("title, starts_at and ends_at are required");
  }
  const result = db
    .prepare(
      "INSERT INTO appointments (customer_id, title, type, starts_at, ends_at, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      body.customer_id ?? null,
      body.title,
      body.type ?? "follow_up",
      body.starts_at,
      body.ends_at,
      body.location ?? "",
      body.notes ?? ""
    );
  const id = Number(result.lastInsertRowid);

  let confirmation: { status: string } | null = null;
  if (body.customer_id) {
    const customer = db
      .prepare("SELECT * FROM customers WHERE id = ?")
      .get(Number(body.customer_id)) as CustomerRow | undefined;
    const appointment = db.prepare("SELECT * FROM appointments WHERE id = ?").get(id) as
      | AppointmentRow
      | undefined;

    if (body.send_confirmation && customer && appointment) {
      const templateKey =
        CONFIRMATION_TEMPLATE_BY_TYPE[appointment.type] ?? "appt_test_drive_confirm";
      const template = getTemplate(templateKey);
      if (template) {
        const rendered = renderTemplate({
          customer,
          template,
          appointment,
          dealership: dealershipName(),
        });
        const { status } = await sendAndLogEmail(customer, rendered.subject, rendered.body);
        confirmation = { status };
        logActivity(customer.id, "appointment", `Confirmation emailed for: ${appointment.title}`);
      }
    } else if (customer) {
      logActivity(customer.id, "appointment", `Appointment scheduled: ${body.title}`);
    }
  }

  const row = db.prepare("SELECT * FROM appointments WHERE id = ?").get(id);
  return ok({ appointment: row, confirmation }, 201);
}
