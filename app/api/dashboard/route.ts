import { db, type CustomerRow, type AppointmentRow, type TurboPassReportRow } from "@/lib/db";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const stageCounts = db
    .prepare("SELECT stage, COUNT(*) AS count FROM customers GROUP BY stage")
    .all() as Array<{ stage: string; count: number }>;
  const counts: Record<string, number> = {};
  for (const s of stageCounts) counts[s.stage] = s.count;

  const recent = db
    .prepare("SELECT * FROM customers ORDER BY updated_at DESC LIMIT 5")
    .all() as CustomerRow[];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekEnd = new Date(today.getTime() + 7 * 86400000);
  const upcoming = db
    .prepare("SELECT * FROM appointments WHERE starts_at >= ? AND starts_at <= ? ORDER BY starts_at ASC LIMIT 10")
    .all(today.toISOString(), weekEnd.toISOString()) as AppointmentRow[];

  const pendingReports = db
    .prepare(
      "SELECT * FROM turbopass_reports WHERE status NOT IN ('report_completed','report_failed','customer_declined','customer_unresponsive') ORDER BY created_at DESC LIMIT 10"
    )
    .all() as TurboPassReportRow[];

  const stats = {
    active_deals:
      (counts.new ?? 0) + (counts.working ?? 0) + (counts.test_drive ?? 0) + (counts.negotiation ?? 0) + (counts.deal_pending ?? 0),
    sold: counts.sold ?? 0,
    docs_needed: (
      db
        .prepare(
          `SELECT COUNT(DISTINCT c.id) AS c FROM customers c
           WHERE c.stage IN ('working','negotiation','deal_pending')
           AND c.id NOT IN (SELECT DISTINCT customer_id FROM files WHERE doc_type IN ('license','insurance'))`
        )
        .get() as { c: number }
    ).c,
    verifications_pending: pendingReports.length,
    units_in_stock: (
      db
        .prepare("SELECT COUNT(*) AS c FROM vehicles WHERE status IN ('in_stock','incoming')")
        .get() as { c: number }
    ).c,
    inventory_value: (
      db
        .prepare("SELECT COALESCE(SUM(asking_price), 0) AS v FROM vehicles WHERE status = 'in_stock'")
        .get() as { v: number }
    ).v,
    deals_pending_funding: (
      db
        .prepare("SELECT COUNT(*) AS c FROM deals WHERE status IN ('pending_lender','approved')")
        .get() as { c: number }
    ).c,
  };

  return ok({ counts, recent, upcoming, pendingReports, stats });
}
