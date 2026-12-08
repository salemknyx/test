import { db, logActivity, type CustomerRow, type DealRow, type LenderRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { checkLenderRequirements, syncVehicleStatus } from "@/lib/deals";

export const dynamic = "force-dynamic";

const SUB_JOIN = `SELECT s.*, l.name AS lender_name FROM deal_submissions s
  LEFT JOIN lenders l ON l.id = s.lender_id WHERE s.deal_id = ? ORDER BY s.created_at DESC`;

export async function GET(req: Request) {
  const dealId = new URL(req.url).searchParams.get("deal_id");
  if (!dealId) return fail("deal_id is required");
  const rows = db.prepare(SUB_JOIN).all(Number(dealId));
  return ok({ submissions: rows });
}

export async function POST(req: Request) {
  const body = await readJson<{ deal_id?: number; lender_id?: number }>(req);
  const deal = db.prepare("SELECT * FROM deals WHERE id = ?").get(Number(body.deal_id)) as
    | (DealRow & Record<string, unknown>)
    | undefined;
  if (!deal) return fail("Deal not found", 404);
  const lender = db.prepare("SELECT * FROM lenders WHERE id = ?").get(Number(body.lender_id)) as
    | LenderRow
    | undefined;
  if (!lender) return fail("Lender not found", 404);
  if (!lender.active) return fail(`${lender.name} is marked inactive`);

  const customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(deal.customer_id) as
    | CustomerRow
    | undefined;
  if (!customer) return fail("Customer not found", 404);

  const check = checkLenderRequirements({
    customer,
    lender,
    sellingPrice: deal.selling_price,
    downPayment: deal.down_payment ?? 0,
    tradeValue: deal.trade_value ?? 0,
    termMonths: deal.term_months,
  });
  if (!check.ok) return fail(check.error ?? "Submission rejected");
  const verified = check.verified!;

  const result = db
    .prepare(
      `INSERT INTO deal_submissions (deal_id, lender_id, turbopass_report_id, income_source, verified_income, status)
       VALUES (?, ?, ?, ?, ?, 'submitted')`
    )
    .run(deal.id, lender.id, verified.reportId, verified.reportType, verified.monthlyIncome);
  const submissionId = Number(result.lastInsertRowid);

  db.prepare("UPDATE deals SET status = 'pending_lender', lender = ? WHERE id = ?").run(lender.name, deal.id);
  logActivity(
    deal.customer_id,
    "deal",
    `Submitted to ${lender.name} with TurboPass ${verified.reportType} report (verified income $${(verified.monthlyIncome ?? 0).toLocaleString()}/mo)`
  );

  return ok({ submission: db.prepare("SELECT * FROM deal_submissions WHERE id = ?").get(submissionId) }, 201);
}

export async function PATCH(req: Request) {
  const body = await readJson<{ submission_id?: number; status?: string; response_notes?: string }>(req);
  const id = Number(body.submission_id);
  const submission = db.prepare("SELECT * FROM deal_submissions WHERE id = ?").get(id) as
    | (import("@/lib/db").DealSubmissionRow & Record<string, unknown>)
    | undefined;
  if (!submission) return fail("Submission not found", 404);

  const status = body.status ?? submission.status;
  const allowed = ["submitted", "approved", "declined", "stipulations", "funded"];
  if (!allowed.includes(status)) return fail("Invalid status");

  db.prepare(
    "UPDATE deal_submissions SET status = ?, response_notes = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(status, body.response_notes ?? submission.response_notes, id);

  const deal = db.prepare("SELECT * FROM deals WHERE id = ?").get(submission.deal_id) as DealRow | undefined;
  if (deal) {
    const dealStatus =
      status === "approved" ? "approved" : status === "declined" ? "structuring" : status === "funded" ? "funded" : deal.status;
    db.prepare("UPDATE deals SET status = ? WHERE id = ?").run(dealStatus, deal.id);
    if (dealStatus !== deal.status) {
      syncVehicleStatus(deal.vehicle_id, dealStatus, deal.customer_id);
    }
    logActivity(deal.customer_id, "deal", `Lender response: ${status}`);
  }

  return ok({ submission: db.prepare("SELECT * FROM deal_submissions WHERE id = ?").get(id) });
}
