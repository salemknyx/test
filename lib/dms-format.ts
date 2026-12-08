export const VEHICLE_STATUS_LABELS: Record<string, string> = {
  in_stock: "In Stock",
  reserved: "Reserved",
  sold: "Sold",
  incoming: "Incoming",
};

export const VEHICLE_STATUS_COLORS: Record<string, string> = {
  in_stock: "bg-emerald-100 text-emerald-700",
  reserved: "bg-amber-100 text-amber-800",
  sold: "bg-slate-200 text-slate-600",
  incoming: "bg-blue-100 text-blue-700",
};

export const DEAL_STATUS_LABELS: Record<string, string> = {
  structuring: "Structuring",
  pending_lender: "Pending Lender",
  approved: "Approved",
  funded: "Funded",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const DEAL_STATUS_COLORS: Record<string, string> = {
  structuring: "bg-slate-100 text-slate-600",
  pending_lender: "bg-amber-100 text-amber-800",
  approved: "bg-blue-100 text-blue-700",
  funded: "bg-emerald-100 text-emerald-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-rose-100 text-rose-700",
};

export const DEAL_TYPE_LABELS: Record<string, string> = {
  finance: "Finance",
  lease: "Lease",
  cash: "Cash",
};
