export const STAGE_LABELS: Record<string, string> = {
  new: "New Lead",
  working: "Working",
  test_drive: "Test Drive",
  negotiation: "Negotiation",
  deal_pending: "Deal Pending",
  sold: "Sold",
  lost: "Lost",
};

export const STAGE_ORDER = ["new", "working", "test_drive", "negotiation", "deal_pending", "sold", "lost"];

export const STAGE_COLORS: Record<string, string> = {
  new: "bg-slate-100 text-slate-700",
  working: "bg-blue-100 text-blue-700",
  test_drive: "bg-indigo-100 text-indigo-700",
  negotiation: "bg-amber-100 text-amber-800",
  deal_pending: "bg-violet-100 text-violet-700",
  sold: "bg-emerald-100 text-emerald-700",
  lost: "bg-rose-100 text-rose-700",
};

export const APPT_TYPE_LABELS: Record<string, string> = {
  test_drive: "Test Drive",
  delivery: "Delivery",
  follow_up: "Follow-up",
  trade_appraisal: "Trade Appraisal",
  f_i: "F&I",
  service: "Service",
};

export const STATUS_LABELS: Record<string, string> = {
  invitation_sent: "Invitation Sent",
  customer_started: "Customer Started",
  customer_working: "Customer Working",
  customer_submitted: "Customer Submitted",
  report_processing: "Processing",
  report_completed: "Completed",
  report_failed: "Failed",
  customer_declined: "Customer Declined",
  customer_unresponsive: "Unresponsive",
};

export const STATUS_COLORS: Record<string, string> = {
  invitation_sent: "bg-slate-100 text-slate-600",
  customer_started: "bg-blue-100 text-blue-700",
  customer_working: "bg-blue-100 text-blue-700",
  customer_submitted: "bg-indigo-100 text-indigo-700",
  report_processing: "bg-amber-100 text-amber-800",
  report_completed: "bg-emerald-100 text-emerald-700",
  report_failed: "bg-rose-100 text-rose-700",
  customer_declined: "bg-rose-100 text-rose-700",
  customer_unresponsive: "bg-slate-100 text-slate-500",
};

export const DOC_TYPE_LABELS: Record<string, string> = {
  license: "Driver's License",
  insurance: "Proof of Insurance",
  paystub: "Paystub",
  bank_statement: "Bank Statement",
  credit_app: "Credit Application",
  title: "Title",
  other: "Other",
};

export function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function fmtMoney(n: number | null | undefined): string {
  if (n == null) return "—";
  return `$${n.toLocaleString()}`;
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
