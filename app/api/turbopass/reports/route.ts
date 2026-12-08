import { db, type CustomerRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { orderReport, REPORT_TYPES, refreshReport, turboPassMode } from "@/lib/turbopass";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const customerId = new URL(req.url).searchParams.get("customer_id");
  const reports = (
    customerId
      ? db
          .prepare("SELECT * FROM turbopass_reports WHERE customer_id = ? ORDER BY created_at DESC")
          .all(Number(customerId))
      : db.prepare("SELECT * FROM turbopass_reports ORDER BY created_at DESC LIMIT 100").all()
  ) as unknown[];
  return ok({ reports, report_types: REPORT_TYPES, mode: turboPassMode() });
}

export async function POST(req: Request) {
  const body = await readJson<{
    customer_id?: number;
    report_type?: string;
    last4_ssn?: string;
    refresh_report_id?: number;
    force_complete_report_id?: number;
  }>(req);

  if (body.refresh_report_id) {
    try {
      const report = await refreshReport(Number(body.refresh_report_id));
      return ok({ report });
    } catch (err) {
      return fail((err as Error).message, 502);
    }
  }

  if (body.force_complete_report_id) {
    const { forceMockComplete } = await import("@/lib/turbopass");
    const report = forceMockComplete(Number(body.force_complete_report_id));
    return ok({ report });
  }

  if (!body.customer_id || !body.report_type) {
    return fail("customer_id and report_type are required");
  }
  if (!REPORT_TYPES[body.report_type]) return fail("Unknown report_type");
  if (body.last4_ssn && !/^\d{4}$/.test(body.last4_ssn)) return fail("last4_ssn must be 4 digits");

  const customer = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(Number(body.customer_id)) as CustomerRow | undefined;
  if (!customer) return fail("Customer not found", 404);

  try {
    const report = await orderReport({
      customerId: customer.id,
      firstName: customer.first_name,
      lastName: customer.last_name,
      email: customer.email,
      reportType: body.report_type,
      last4Ssn: body.last4_ssn ?? "",
      referenceNumber: `DEAL-${customer.id}-${Date.now()}`,
    });
    return ok({ report }, 201);
  } catch (err) {
    return fail((err as Error).message, 502);
  }
}
