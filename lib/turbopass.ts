import { randomUUID } from "crypto";
import { db, getSetting, logActivity, type TurboPassReportRow } from "./db";

const API_BASE = "https://app.turbopasspoi.com/api/v2";

export const REPORT_TYPES: Record<string, { label: string; description: string }> = {
  banking: {
    label: "Banking Report",
    description: "Verifies income and employment from the customer's bank account",
  },
  paystub: {
    label: "PayStub Report",
    description: "Verifies income from employer paystubs with YTD details",
  },
  employment: {
    label: "Employment Report",
    description: "Verifies current employment status and rate of pay",
  },
  identity: {
    label: "Identity Report",
    description: "Verifies the customer's identity",
  },
  residence: {
    label: "Residence Report",
    description: "Verifies the customer's proof of residence",
  },
  insurance: {
    label: "Insurance Report",
    description: "Verifies active auto insurance",
  },
};

export const REPORT_STATUSES = [
  "invitation_sent",
  "customer_started",
  "customer_working",
  "customer_submitted",
  "report_processing",
  "report_completed",
  "report_failed",
  "customer_declined",
  "customer_unresponsive",
] as const;

export type MockResult = {
  employment_status: string;
  job_type: string;
  employer: string;
  monthly_income: number;
  verified_identity: boolean;
  verified_residence: boolean;
  insurance_active: boolean;
};

export function turboPassMode(): "real" | "mock" {
  return getSetting("TURBOPASS_ACCESS_TOKEN") ? "real" : "mock";
}

async function apiCall(path: string, init: RequestInit) {
  const token = getSetting("TURBOPASS_ACCESS_TOKEN");
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!res.ok) {
    throw new Error(`TurboPass API ${res.status}: ${typeof body === "string" ? body : JSON.stringify(body)}`);
  }
  return body as Record<string, unknown>;
}

export async function verifyOrganization(uuid: string) {
  return apiCall(`/organization/get?uuid=${encodeURIComponent(uuid)}`, { method: "GET" });
}

function mockResult(customerId: number): MockResult {
  const employers = ["Lone Star Logistics", "H-E-B Distribution", "Memorial Hermann", "Self-Employed / 1099", "Katy ISD"];
  const employer = employers[customerId % employers.length];
  const monthly = 3400 + ((customerId * 577) % 4100);
  return {
    employment_status: "employed",
    job_type: customerId % 3 === 0 ? "self_employed" : "w2",
    employer,
    monthly_income: monthly,
    verified_identity: true,
    verified_residence: true,
    insurance_active: customerId % 4 !== 0,
  };
}

function advanceMock(report: TurboPassReportRow, now: number): TurboPassReportRow {
  if (report.status === "report_completed" || report.status === "report_failed") return report;
  const created = new Date(report.created_at + "Z").getTime();
  const elapsed = (now - created) / 1000;

  let status: string;
  if (elapsed < 30) status = "invitation_sent";
  else if (elapsed < 90) status = "customer_working";
  else if (elapsed < 150) status = "customer_submitted";
  else status = "report_completed";

  if (status !== report.status) {
    db.prepare("UPDATE turbopass_reports SET status = ?, updated_at = ? WHERE id = ?").run(
      status,
      new Date(now).toISOString().replace("T", " ").slice(0, 19),
      report.id
    );
    report.status = status as TurboPassReportRow["status"];
    if (status === "report_completed") {
      db.prepare("UPDATE turbopass_reports SET result = ? WHERE id = ?").run(
        JSON.stringify(mockResult(report.customer_id)),
        report.id
      );
    }
  }
  return report;
}

export async function orderReport(input: {
  customerId: number;
  firstName: string;
  lastName: string;
  email: string;
  reportType: string;
  last4Ssn: string;
  referenceNumber: string;
}): Promise<TurboPassReportRow> {
  const mode = turboPassMode();
  const webhookUrl = getSetting("TURBOPASS_WEBHOOK_URL");
  let uuid: string = randomUUID();
  let created: TurboPassReportRow;

  if (mode === "real") {
    const orgUuid = getSetting("TURBOPASS_ORGANIZATION_UUID");
    if (!orgUuid) throw new Error("TURBOPASS_ORGANIZATION_UUID is not set");
    const body: Record<string, unknown> = {
      organization_uuid: orgUuid,
      report_type: input.reportType,
      first_name: input.firstName,
      last_name: input.lastName,
      last_four_ssn: input.last4Ssn,
      email_address: input.email,
      silent_invitation: false,
      reference_number: input.referenceNumber,
      language: "en",
      should_include_face_match: false,
      customer_id: `CUST-${input.customerId}`,
      deal_id: `DEAL-${input.customerId}-${Date.now()}`,
    };
    if (webhookUrl) body.webhook_url = webhookUrl;
    const res = await apiCall("/turbopass/create", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (res.uuid) uuid = String(res.uuid);
    created = insertReport(input.customerId, uuid, input.reportType, input.last4Ssn, "invitation_sent", "real");
  } else {
    created = insertReport(input.customerId, uuid, input.reportType, input.last4Ssn, "invitation_sent", "mock");
    advanceMock(created, Date.now());
  }

  logActivity(
    input.customerId,
    "turbopass",
    `TurboPass ${REPORT_TYPES[input.reportType]?.label ?? input.reportType} ordered (${mode} mode)`
  );
  return created;
}

function insertReport(
  customerId: number,
  uuid: string,
  reportType: string,
  last4Ssn: string,
  status: string,
  mode: "real" | "mock"
): TurboPassReportRow {
  db.prepare(
    "INSERT INTO turbopass_reports (customer_id, uuid, report_type, last4_ssn, status, mode) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(customerId, uuid, reportType, last4Ssn, status, mode);
  return db
    .prepare("SELECT * FROM turbopass_reports WHERE id = last_insert_rowid()")
    .get() as TurboPassReportRow;
}

export async function refreshReport(reportId: number): Promise<TurboPassReportRow> {
  const report = db.prepare("SELECT * FROM turbopass_reports WHERE id = ?").get(reportId) as
    | TurboPassReportRow
    | undefined;
  if (!report) throw new Error("Report not found");

  if (report.mode === "mock") {
    return advanceMock(report, Date.now());
  }

  const res = await apiCall(`/turbopass/status?uuid=${encodeURIComponent(report.uuid)}`, {
    method: "GET",
  });
  const status = String(res.status ?? report.status);
  const result = res.result ? JSON.stringify(res.result) : report.result;
  db.prepare("UPDATE turbopass_reports SET status = ?, result = ?, updated_at = datetime('now') WHERE id = ?").run(
    status,
    result,
    report.id
  );
  if (status !== report.status) {
    logActivity(report.customer_id, "turbopass", `TurboPass report status: ${status}`);
  }
  return db.prepare("SELECT * FROM turbopass_reports WHERE id = ?").get(reportId) as TurboPassReportRow;
}

export function applyWebhook(payload: { uuid?: string; status?: string; result?: unknown }) {
  if (!payload.uuid) throw new Error("Webhook payload missing uuid");
  const report = db.prepare("SELECT * FROM turbopass_reports WHERE uuid = ?").get(payload.uuid) as
    | TurboPassReportRow
    | undefined;
  if (!report) return null;
  const status = String(payload.status ?? report.status);
  const result = payload.result ? JSON.stringify(payload.result) : report.result;
  db.prepare("UPDATE turbopass_reports SET status = ?, result = ?, updated_at = datetime('now') WHERE id = ?").run(
    status,
    result,
    report.id
  );
  logActivity(report.customer_id, "turbopass", `TurboPass webhook: ${status}`);
  return { reportId: report.id, status };
}

export function forceMockComplete(reportId: number): TurboPassReportRow {
  const report = db.prepare("SELECT * FROM turbopass_reports WHERE id = ?").get(reportId) as
    | TurboPassReportRow
    | undefined;
  if (!report) throw new Error("Report not found");
  db.prepare(
    "UPDATE turbopass_reports SET status = 'report_completed', result = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(JSON.stringify(mockResult(report.customer_id)), report.id);
  logActivity(report.customer_id, "turbopass", "TurboPass report completed (simulated)");
  return db.prepare("SELECT * FROM turbopass_reports WHERE id = ?").get(reportId) as TurboPassReportRow;
}
