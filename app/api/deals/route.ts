import { db, logActivity, type CustomerRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { monthlyPayment } from "@/lib/finance";
import { syncVehicleStatus, getVerifiedIncome } from "@/lib/deals";

export const dynamic = "force-dynamic";

const DEAL_JOIN = `SELECT d.*, c.first_name || ' ' || c.last_name AS customer_name, c.stage AS customer_stage,
  v.stock_number, v.year AS v_year, v.make AS v_make, v.model AS v_model, v.trim AS v_trim, v.cost AS v_cost, v.status AS vehicle_status
  FROM deals d
  LEFT JOIN customers c ON c.id = d.customer_id
  LEFT JOIN vehicles v ON v.id = d.vehicle_id`;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const customerId = url.searchParams.get("customer_id");
  const deals = (
    customerId
      ? db.prepare(`${DEAL_JOIN} WHERE d.customer_id = ? ORDER BY d.created_at DESC`).all(Number(customerId))
      : db.prepare(`${DEAL_JOIN} ORDER BY d.created_at DESC`).all()
  ) as Array<Record<string, unknown>>;

  const verifications: Record<number, ReturnType<typeof getVerifiedIncome>> = {};
  const seen = new Set<number>();
  for (const d of deals) {
    const cid = Number(d.customer_id);
    if (!seen.has(cid)) {
      seen.add(cid);
      verifications[cid] = getVerifiedIncome(cid);
    }
  }

  return ok({ deals, verifications });
}

type NewDeal = {
  customer_id?: number;
  vehicle_id?: number | null;
  deal_type?: string;
  selling_price?: number | null;
  down_payment?: number | null;
  trade_value?: number | null;
  term_months?: number | null;
  apr?: number | null;
  lender?: string;
  status?: string;
  notes?: string;
};

export async function POST(req: Request) {
  const body = await readJson<NewDeal>(req);
  if (!body.customer_id) return fail("customer_id is required");

  const customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(Number(body.customer_id)) as
    | CustomerRow
    | undefined;
  if (!customer) return fail("Customer not found", 404);

  const selling = body.selling_price ?? null;
  const down = body.down_payment ?? 0;
  const trade = body.trade_value ?? 0;
  const term = body.term_months ?? null;
  const apr = body.apr ?? 0;
  const monthly = selling != null && term ? monthlyPayment(selling, down, trade, apr, term) : null;

  const result = db
    .prepare(
      `INSERT INTO deals (customer_id, vehicle_id, deal_type, selling_price, down_payment, trade_value, term_months, apr, monthly_payment, lender, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      body.customer_id,
      body.vehicle_id ?? null,
      body.deal_type ?? "finance",
      selling,
      down,
      trade,
      term,
      apr,
      monthly,
      body.lender ?? "",
      body.status ?? "structuring",
      body.notes ?? ""
    );
  const id = Number(result.lastInsertRowid);
  logActivity(body.customer_id, "deal", `Deal created (${body.deal_type ?? "finance"})`);
  syncVehicleStatus(body.vehicle_id, body.status ?? "structuring", body.customer_id);

  const row = db.prepare("SELECT * FROM deals WHERE id = ?").get(id);
  return ok({ deal: row }, 201);
}

export async function PATCH(req: Request) {
  const body = await readJson<{ deal_id?: number } & NewDeal>(req);
  const id = Number(body.deal_id);
  const existing = db.prepare("SELECT * FROM deals WHERE id = ?").get(id) as
    | (NewDeal & { customer_id: number; down_payment: number | null; trade_value: number | null; apr: number | null; term_months: number | null; selling_price: number | null; vehicle_id: number | null })
    | undefined;
  if (!existing) return fail("Deal not found", 404);

  const selling = body.selling_price ?? existing.selling_price;
  const down = body.down_payment ?? existing.down_payment ?? 0;
  const trade = body.trade_value ?? existing.trade_value ?? 0;
  const term = body.term_months ?? existing.term_months;
  const apr = body.apr ?? existing.apr ?? 0;
  const monthly = selling != null && term ? monthlyPayment(selling, down, trade, apr, term) : null;
  const status = body.status ?? existing.status ?? "structuring";

  db.prepare(
    `UPDATE deals SET deal_type = ?, selling_price = ?, down_payment = ?, trade_value = ?, term_months = ?,
     apr = ?, monthly_payment = ?, lender = ?, status = ?, notes = ? WHERE id = ?`
  ).run(
    body.deal_type ?? existing.deal_type,
    selling,
    down,
    trade,
    term,
    apr,
    monthly,
    body.lender ?? existing.lender,
    status,
    body.notes ?? existing.notes,
    id
  );

  syncVehicleStatus(body.vehicle_id ?? existing.vehicle_id, status, existing.customer_id);

  return ok({ deal: db.prepare("SELECT * FROM deals WHERE id = ?").get(id) });

  return ok({ deal: db.prepare("SELECT * FROM deals WHERE id = ?").get(id) });
}
