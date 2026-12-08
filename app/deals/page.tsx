"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fmtMoney, fmtDate } from "@/lib/format";
import { DEAL_STATUS_COLORS, DEAL_STATUS_LABELS, DEAL_TYPE_LABELS } from "@/lib/dms-format";

type Deal = {
  id: number;
  customer_id: number;
  customer_name: string;
  vehicle_id: number | null;
  stock_number: string | null;
  v_year: number | null;
  v_make: string | null;
  v_model: string | null;
  v_trim: string | null;
  v_cost: number | null;
  deal_type: string;
  selling_price: number | null;
  down_payment: number | null;
  trade_value: number | null;
  term_months: number | null;
  apr: number | null;
  monthly_payment: number | null;
  lender: string;
  status: string;
  created_at: string;
};

type Verification = {
  reportId: number;
  reportType: string;
  monthlyIncome: number | null;
  employer: string | null;
} | null;

type Submission = {
  id: number;
  deal_id: number;
  lender_name: string;
  income_source: string;
  verified_income: number | null;
  status: string;
  created_at: string;
};

type CustomerOpt = { id: number; first_name: string; last_name: string };
type VehicleOpt = { id: number; stock_number: string; year: number; make: string; model: string; trim: string; status: string };
type Lender = { id: number; name: string; active: number; min_monthly_income: number | null; min_down_pct: number | null; max_term_months: number | null };

const empty = {
  customer_id: "", vehicle_id: "", deal_type: "finance",
  selling_price: "", down_payment: "", trade_value: "",
  term_months: "60", apr: "9.9", lender_id: "", notes: "",
};

export default function DealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [verifications, setVerifications] = useState<Record<number, Verification>>({});
  const [submissions, setSubmissions] = useState<Record<number, Submission[]>>({});
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOpt[]>([]);
  const [lenders, setLenders] = useState<Lender[]>([]);
  const [selectedLender, setSelectedLender] = useState<Record<number, string>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...empty });
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch("/api/deals").then((r) => r.json()).then((d) => {
      setDeals(d.deals);
      setVerifications(d.verifications ?? {});
    });
    fetch("/api/customers").then((r) => r.json()).then((d) => setCustomers(d.customers));
    fetch("/api/vehicles").then((r) => r.json()).then((d) => setVehicles(d.vehicles));
    fetch("/api/lenders").then((r) => r.json()).then((d) => setLenders(d.lenders));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function loadSubmissions(dealId: number) {
    fetch(`/api/deals/submissions?deal_id=${dealId}`)
      .then((r) => r.json())
      .then((d) => setSubmissions((s) => ({ ...s, [dealId]: d.submissions ?? [] })));
  }

  async function createDeal(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: Number(form.customer_id),
        vehicle_id: form.vehicle_id ? Number(form.vehicle_id) : null,
        deal_type: form.deal_type,
        selling_price: form.selling_price ? Number(form.selling_price) : null,
        down_payment: form.down_payment ? Number(form.down_payment) : 0,
        trade_value: form.trade_value ? Number(form.trade_value) : 0,
        term_months: form.term_months ? Number(form.term_months) : null,
        apr: form.apr ? Number(form.apr) : 0,
        notes: form.notes,
      }),
    });
    if (!res.ok) {
      const out = await res.json();
      setError(out.error ?? "Failed to create deal");
      return;
    }
    setForm({ ...empty });
    setShowForm(false);
    load();
  }

  async function submitToLender(deal: Deal) {
    setError("");
    const lenderId = selectedLender[deal.id];
    if (!lenderId) {
      setError("Pick a lender first");
      return;
    }
    const res = await fetch("/api/deals/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deal_id: deal.id, lender_id: Number(lenderId) }),
    });
    if (!res.ok) {
      const out = await res.json();
      setError(out.error ?? "Submission failed");
    } else {
      loadSubmissions(deal.id);
      load();
    }
  }

  async function respond(submission: Submission, status: string) {
    await fetch("/api/deals/submissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submission_id: submission.id, status }),
    });
    loadSubmissions(submission.deal_id);
    load();
  }

  const previewPayment = (() => {
    const p = Number(form.selling_price || 0);
    const t = Number(form.term_months || 0);
    if (!p || !t) return null;
    const d = Number(form.down_payment || 0);
    const tr = Number(form.trade_value || 0);
    const apr = Number(form.apr || 0);
    const r = apr / 100 / 12;
    const af = Math.max(p - d - tr, 0);
    return r > 0 ? Math.round((af * r) / (1 - Math.pow(1 + r, -t))) : Math.round(af / t);
  })();

  return (
    <div className="max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Deals</h1>
          <p className="text-slate-500 text-sm">Deal jackets with TurboPass verification and lender submissions</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>+ New Deal</button>
      </div>

      {error && <div className="card p-3 mb-4 text-sm text-rose-600 border-rose-200">{error}</div>}

      {showForm && (
        <form onSubmit={createDeal} className="card p-5 mb-6 grid md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="label">Customer *</label>
            <select className="input" required value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
              <option value="">— select —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label">Vehicle (reserves it)</label>
            <select className="input" value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}>
              <option value="">— none —</option>
              {vehicles.filter((v) => v.status !== "sold").map((v) => (
                <option key={v.id} value={v.id}>#{v.stock_number} {v.year} {v.make} {v.model} {v.trim}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Type</label>
            <select className="input" value={form.deal_type} onChange={(e) => setForm({ ...form, deal_type: e.target.value })}>
              {Object.entries(DEAL_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div><label className="label">Selling price ($)</label><input className="input" type="number" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} /></div>
          <div><label className="label">Down ($)</label><input className="input" type="number" value={form.down_payment} onChange={(e) => setForm({ ...form, down_payment: e.target.value })} /></div>
          <div><label className="label">Trade value ($)</label><input className="input" type="number" value={form.trade_value} onChange={(e) => setForm({ ...form, trade_value: e.target.value })} /></div>
          <div><label className="label">Term (mo)</label><input className="input" type="number" value={form.term_months} onChange={(e) => setForm({ ...form, term_months: e.target.value })} /></div>
          <div><label className="label">APR %</label><input className="input" type="number" step="0.1" value={form.apr} onChange={(e) => setForm({ ...form, apr: e.target.value })} /></div>
          <div className="flex items-end text-sm text-slate-600 pb-2">
            {previewPayment != null && <span>Est. payment: <b>{fmtMoney(previewPayment)}/mo</b></span>}
          </div>
          <div className="md:col-span-3"><label className="label">Notes</label><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex gap-2 items-end justify-end">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Create Deal</button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {deals.map((d) => {
          const verified = verifications[d.customer_id];
          const subs = submissions[d.id];
          const gross = d.v_cost != null && d.selling_price != null ? d.selling_price - d.v_cost : null;
          return (
            <div key={d.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/customers/${d.customer_id}`} className="font-semibold hover:text-brand-600">
                    {d.customer_name}
                  </Link>
                  <span className="text-slate-400"> · </span>
                  {d.vehicle_id ? (
                    <span className="text-sm">{d.v_year} {d.v_make} {d.v_model} {d.v_trim} <span className="text-slate-400">#{d.stock_number}</span></span>
                  ) : (
                    <span className="text-sm text-slate-400">No vehicle attached</span>
                  )}
                  <div className="flex flex-wrap gap-2 mt-1.5">
                    <span className={`badge ${DEAL_STATUS_COLORS[d.status]}`}>{DEAL_STATUS_LABELS[d.status]}</span>
                    <span className="badge bg-slate-100 text-slate-600">{DEAL_TYPE_LABELS[d.deal_type]}</span>
                    {verified ? (
                      <span className="badge bg-emerald-100 text-emerald-700" title={`TurboPass ${verified.reportType} report`}>
                        🛡️ TurboPass verified: {fmtMoney(verified.monthlyIncome)}/mo ({verified.employer})
                      </span>
                    ) : (
                      <Link href={`/customers/${d.customer_id}`} className="badge bg-amber-100 text-amber-800 hover:underline">
                        ⚠️ TurboPass verification needed
                      </Link>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold">{fmtMoney(d.monthly_payment)}<span className="text-sm font-normal text-slate-400">/mo</span></div>
                  <div className="text-xs text-slate-500">
                    {fmtMoney(d.selling_price)} · {fmtMoney(d.down_payment)} down · {fmtMoney(d.trade_value)} trade
                  </div>
                  {d.term_months && <div className="text-xs text-slate-400">{d.term_months} mo @ {d.apr}% APR</div>}
                  {gross != null && <div className="text-xs text-emerald-600">+{fmtMoney(gross)} front-end gross</div>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-slate-100">
                <select
                  className="input !w-auto !py-1.5"
                  value={selectedLender[d.id] ?? ""}
                  onChange={(e) => setSelectedLender((s) => ({ ...s, [d.id]: e.target.value }))}
                >
                  <option value="">Choose lender…</option>
                  {lenders.filter((l) => l.active).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} (min {fmtMoney(l.min_monthly_income)}/mo, {l.min_down_pct ?? 0}% down, ≤{l.max_term_months ?? "—"}mo)
                    </option>
                  ))}
                </select>
                <button className="btn-primary !py-1.5" onClick={() => submitToLender(d)}>
                  Submit with TurboPass
                </button>
                {d.lender && <span className="text-xs text-slate-400">Current: {d.lender}</span>}
              </div>

              {(subs ?? []).length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {subs.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm bg-slate-50 rounded-lg px-3 py-2">
                      <span>
                        <b>{s.lender_name}</b> · {fmtDate(s.created_at)} · TurboPass {s.income_source} ({fmtMoney(s.verified_income)}/mo)
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={`badge ${DEAL_STATUS_COLORS[s.status] ?? "bg-slate-100 text-slate-600"}`}>{s.status}</span>
                        {["approved", "funded", "declined", "stipulations"].includes(s.status) === false && (
                          <>
                            <button className="btn-ghost !py-0.5 !px-2 !text-xs" onClick={() => respond(s, "approved")}>Approve</button>
                            <button className="btn-ghost !py-0.5 !px-2 !text-xs" onClick={() => respond(s, "stipulations")}>Stips</button>
                            <button className="btn-danger !py-0.5 !px-2 !text-xs" onClick={() => respond(s, "declined")}>Decline</button>
                          </>
                        )}
                        {s.status === "approved" && (
                          <button className="btn-primary !py-0.5 !px-2 !text-xs" onClick={() => respond(s, "funded")}>Mark funded</button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {subs == null && (
                <button className="text-xs text-brand-600 hover:underline mt-2" onClick={() => loadSubmissions(d.id)}>
                  Show submission history
                </button>
              )}
            </div>
          );
        })}
        {deals.length === 0 && (
          <div className="card p-6 text-sm text-slate-500">No deals yet. Create one to start the lender workflow.</div>
        )}
      </div>
    </div>
  );
}
