import { db, type AppointmentRow, type CustomerRow } from "@/lib/db";
import { fail, ok } from "@/lib/api";
import { TEMPLATES, renderTemplate } from "@/lib/email-templates";
import { dealershipName } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");
  const appointmentId = url.searchParams.get("appointment_id");

  let customer: CustomerRow | undefined;
  if (customerId) {
    customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(Number(customerId)) as
      | CustomerRow
      | undefined;
  }

  let appointment: AppointmentRow | undefined;
  if (appointmentId) {
    appointment = db.prepare("SELECT * FROM appointments WHERE id = ?").get(Number(appointmentId)) as
      | AppointmentRow
      | undefined;
  }

  const dealership = dealershipName();

  const templates = TEMPLATES.map((t) => {
    if (customer) {
      const rendered = renderTemplate({ customer, template: t, appointment, dealership });
      return { ...t, rendered_subject: rendered.subject, rendered_body: rendered.body };
    }
    return { ...t, rendered_subject: null, rendered_body: null };
  });

  return ok({ templates, dealership });
}
