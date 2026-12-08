import { db, logActivity, type TurboPassReportRow, type VehicleRow, type CustomerRow } from "./db";

export function syncVehicleStatus(
  vehicleId: number | null | undefined,
  dealStatus: string,
  customerId: number
) {
  if (!vehicleId) return;
  const vehicle = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(vehicleId) as VehicleRow | undefined;
  if (!vehicle) return;

  if (dealStatus === "funded" || dealStatus === "delivered") {
    if (vehicle.status !== "sold") {
      db.prepare("UPDATE vehicles SET status = 'sold', updated_at = datetime('now') WHERE id = ?").run(vehicleId);
    }
    db.prepare("UPDATE customers SET stage = 'sold', updated_at = datetime('now') WHERE id = ?").run(customerId);
    logActivity(customerId, "deal", `Deal ${dealStatus} - vehicle ${vehicle.stock_number} marked sold`);
  } else if (dealStatus === "cancelled") {
    if (vehicle.status === "reserved") {
      db.prepare("UPDATE vehicles SET status = 'in_stock', updated_at = datetime('now') WHERE id = ?").run(vehicleId);
      logActivity(customerId, "deal", `Deal cancelled - vehicle ${vehicle.stock_number} back in stock`);
    }
  } else {
    if (vehicle.status === "in_stock") {
      db.prepare("UPDATE vehicles SET status = 'reserved', updated_at = datetime('now') WHERE id = ?").run(vehicleId);
      logActivity(customerId, "deal", `Vehicle ${vehicle.stock_number} reserved for deal`);
    }
  }
}

export type VerifiedIncome = {
  reportId: number;
  reportType: string;
  monthlyIncome: number | null;
  employer: string | null;
  completedAt: string;
};

export function getVerifiedIncome(customerId: number): VerifiedIncome | null {
  const report = db
    .prepare(
      "SELECT * FROM turbopass_reports WHERE customer_id = ? AND status = 'report_completed' ORDER BY updated_at DESC LIMIT 1"
    )
    .get(customerId) as TurboPassReportRow | undefined;
  if (!report) return null;

  let parsed: Record<string, unknown> = {};
  try {
    parsed = report.result ? JSON.parse(report.result) : {};
  } catch {
    parsed = {};
  }
  return {
    reportId: report.id,
    reportType: report.report_type,
    monthlyIncome: parsed.monthly_income != null ? Number(parsed.monthly_income) : null,
    employer: parsed.employer ? String(parsed.employer) : null,
    completedAt: report.updated_at,
  };
}

export type SubmissionCheck = {
  ok: boolean;
  error?: string;
  verified?: VerifiedIncome;
};

export function checkLenderRequirements(input: {
  customer: CustomerRow;
  lender: {
    name: string;
    min_monthly_income: number | null;
    min_down_pct: number | null;
    max_term_months: number | null;
  };
  sellingPrice: number | null;
  downPayment: number;
  tradeValue: number;
  termMonths: number | null;
}): SubmissionCheck {
  const verified = getVerifiedIncome(input.customer.id);
  if (!verified) {
    return {
      ok: false,
      error:
        "No completed TurboPass report for this customer. Order a report and let the customer finish verification before submitting to a lender.",
    };
  }

  const { lender } = input;
  if (
    lender.min_monthly_income != null &&
    verified.monthlyIncome != null &&
    verified.monthlyIncome < lender.min_monthly_income
  ) {
    return {
      ok: false,
      error: "Verified income $" + verified.monthlyIncome.toLocaleString() + "/mo is below " + lender.name + "'s minimum of $" + lender.min_monthly_income.toLocaleString() + "/mo.",
      verified,
    };
  }

  if (lender.min_down_pct != null && input.sellingPrice && input.sellingPrice > 0) {
    const equity = input.downPayment + input.tradeValue;
    const pct = Math.round((equity / input.sellingPrice) * 100);
    if (pct < lender.min_down_pct) {
      return {
        ok: false,
        error: "Down + trade ($" + equity.toLocaleString() + ") is " + pct + "% of price; " + lender.name + " requires at least " + lender.min_down_pct + "%.",
        verified,
      };
    }
  }

  if (lender.max_term_months != null && input.termMonths && input.termMonths > lender.max_term_months) {
    return {
      ok: false,
      error: "Term of " + input.termMonths + " months exceeds " + lender.name + "'s maximum of " + lender.max_term_months + " months.",
      verified,
    };
  }

  return { ok: true, verified };
}
