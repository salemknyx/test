import {
  db,
  logActivity,
  type AppointmentRow,
  type CustomerRow,
  type EmailRow,
  type FileRow,
  type TurboPassReportRow,
  type ActivityRow,
} from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { getVerifiedIncome } from "@/lib/deals";

export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

type NewCustomer = {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  stage?: string;
  vehicle_interest?: string;
  trade_in?: string;
  monthly_budget?: number | null;
  credit_tier?: string;
  notes?: string;
};

const STAGES = ["new", "working", "test_drive", "negotiation", "deal_pending", "sold", "lost"];

export async function GET(_req: Request, { params }: Params) {
  const id = Number(params.id);
  const customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(id) as CustomerRow | undefined;
  if (!customer) return fail("Customer not found", 404);

  const emails = db
    .prepare("SELECT * FROM emails WHERE customer_id = ? ORDER BY created_at ASC")
    .all(id) as EmailRow[];
  const appointments = db
    .prepare("SELECT * FROM appointments WHERE customer_id = ? ORDER BY starts_at ASC")
    .all(id) as AppointmentRow[];
  const files = db
    .prepare("SELECT * FROM files WHERE customer_id = ? ORDER BY uploaded_at DESC")
    .all(id) as FileRow[];
  const turbopass = db
    .prepare("SELECT * FROM turbopass_reports WHERE customer_id = ? ORDER BY created_at DESC")
    .all(id) as TurboPassReportRow[];
  const activities = db
    .prepare("SELECT * FROM activities WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50")
    .all(id) as ActivityRow[];
  const deals = db
    .prepare(
      `SELECT d.*, v.stock_number, v.year AS v_year, v.make AS v_make, v.model AS v_model, v.trim AS v_trim
       FROM deals d LEFT JOIN vehicles v ON v.id = d.vehicle_id
       WHERE d.customer_id = ? ORDER BY d.created_at DESC`
    )
    .all(id) as Array<Record<string, unknown>>;
  const submissions = db
    .prepare(
      `SELECT s.*, l.name AS lender_name FROM deal_submissions s
       LEFT JOIN lenders l ON l.id = s.lender_id
       WHERE s.deal_id IN (SELECT id FROM deals WHERE customer_id = ?) ORDER BY s.created_at DESC`
    )
    .all(id) as Array<Record<string, unknown>>;

  return ok({
    customer,
    emails,
    appointments,
    files,
    turbopass,
    activities,
    deals,
    submissions,
    verifiedIncome: getVerifiedIncome(id),
    stages: STAGES,
  });
}

export async function PATCH(req: Request, { params }: Params) {
  const id = Number(params.id);
  const existing = db.prepare("SELECT * FROM customers WHERE id = ?").get(id) as CustomerRow | undefined;
  if (!existing) return fail("Customer not found", 404);

  const body = await readJson<Partial<NewCustomer> & { stage?: string }>(req);
  const next = { ...existing, ...body } as CustomerRow;

  db.prepare(
    `UPDATE customers SET first_name = ?, last_name = ?, email = ?, phone = ?, stage = ?, vehicle_interest = ?,
     trade_in = ?, monthly_budget = ?, credit_tier = ?, notes = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    next.first_name,
    next.last_name,
    next.email,
    next.phone,
    next.stage,
    next.vehicle_interest,
    next.trade_in,
    next.monthly_budget ?? null,
    next.credit_tier,
    next.notes,
    id
  );

  if (body.stage && body.stage !== existing.stage) {
    logActivity(id, "stage", `Stage moved: ${existing.stage} -> ${body.stage}`);
  }
  const row = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);
  return ok({ customer: row });
}

export async function DELETE(_req: Request, { params }: Params) {
  const id = Number(params.id);
  db.prepare("DELETE FROM customers WHERE id = ?").run(id);
  return ok({ deleted: true });
}
