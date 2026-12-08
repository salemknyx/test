import { db, logActivity, type CustomerRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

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

export async function GET(req: Request) {
  const stage = new URL(req.url).searchParams.get("stage");
  const rows = (
    stage
      ? db.prepare("SELECT * FROM customers WHERE stage = ? ORDER BY updated_at DESC").all(stage)
      : db.prepare("SELECT * FROM customers ORDER BY updated_at DESC").all()
  ) as CustomerRow[];
  return ok({ customers: rows });
}

export async function POST(req: Request) {
  const body = await readJson<NewCustomer>(req);
  if (!body.first_name || !body.last_name || !body.email) {
    return fail("first_name, last_name and email are required");
  }
  const result = db
    .prepare(
      `INSERT INTO customers (first_name, last_name, email, phone, stage, vehicle_interest, trade_in, monthly_budget, credit_tier, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      body.first_name,
      body.last_name,
      body.email,
      body.phone ?? "",
      body.stage ?? "new",
      body.vehicle_interest ?? "",
      body.trade_in ?? "",
      body.monthly_budget ?? null,
      body.credit_tier ?? "unknown",
      body.notes ?? ""
    );
  const id = Number(result.lastInsertRowid);
  logActivity(id, "created", "Customer added to CRM");
  const row = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);
  return ok({ customer: row }, 201);
}
