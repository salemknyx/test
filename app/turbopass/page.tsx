"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { REPORT_TYPES, REPORT_STATUSES } from "@/lib/turbopass-types";
import { STATUS_COLORS, STATUS_LABELS, fmtDateTime } from "@/lib/format";

type Report = {
  id: number;
  customer_id: number;
  uuid: string;
  report_type: string;
  status: string;
  mode: string;
  result: string;
  created_at: string;
};

type CustomerOpt = { id: number; first_name: string; last_name: string };

export default function TurboPassPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [mode, setMode] = useState("mock");
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({ customer_id: "", report_type: "banking", last4_ssn: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch("/api/turbopass/reports")
      .then((r) => r.json())
      .then((d) => {
        setReports(d.reports);
        setMode(d.mode);
      });
  }, []);

  useEffect(() => {
    load();
    fetch("/api/customers").then((r) => r.json()).then((d) => setCustomers(d.customers));
  }, [load]);

  async function order(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/turbopass/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: Number(form.customer_id),
        report_type: form.report_type,
        last4_ssn: form.last4_ssn,
      }),
    });
    if (!res.ok) {
      const out = await res.json();
      setError(out.error ?? "Failed to order report");
    } else {
      setForm({ ...form, last4_ssn: "" });
      load();
    }
    setBusy(false);
  }

  async function refresh(id: number) {
    await fetch("/api/turbopass/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_report_id: id }),
    });
    load();
  }

  const nameOf = (id: number) => {
    const c = customers.find((x) => x.id === id);
    return c ? `${c.first_name} ${c.last_name}` : `Customer #${id}`;
  };

  const filtered = reports.filter((r) => statusFilter === "all" || r.status === statusFilter);

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-2xl font-bold tracking-tight">TurboPass Verification</h1>
        <span className={`badge ${mode === "real" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
          {mode === "real" ? "● Live API" : "● Mock mode"}
        </span>
      </div>
      <p className="text-slate-500 text-sm mb-6">
        Order income, employment, identity, residence, and insurance verification reports from the TurboPass
        Partner API. Statuses update via webhooks or manual refresh.
      </p>

      <form onSubmit={order} className="card p-5 mb-6 grid md:grid-cols-4 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="label">Customer *</label>
          <select className="input" required value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
            <option value="">— select customer —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Report type</label>
          <select className="input" value={form.report_type} onChange={(e) => setForm({ ...form, report_type: e.target.value })}>
            {Object.entries(REPORT_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Last 4 SSN</label>
          <input
            className="input"
            maxLength={4}
            inputMode="numeric"
            value={form.last4_ssn}
            onChange={(e) => setForm({ ...form, last4_ssn: e.target.value.replace(/\D/g, "") })}
          />
        </div>
        <div className="md:col-span-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {REPORT_TYPES[form.report_type]?.description}
          </span>
          <button className="btn-primary" disabled={busy}>{busy ? "Ordering…" : "Order Report"}</button>
        </div>
        {error && <p className="md:col-span-4 text-sm text-rose-600">{error}</p>}
      </form>

      <div className="flex flex-wrap gap-2 mb-4">
        {["all", ...REPORT_STATUSES].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`badge !px-3 !py-1.5 ${statusFilter === s ? "bg-brand-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}
          >
            {s === "all" ? "All" : STATUS_LABELS[s] ?? s}
          </button>
        ))}
      </div>

      <div className="card divide-y divide-slate-100">
        {filtered.map((r) => {
          let result: Record<string, unknown> | null = null;
          try { result = r.result ? JSON.parse(r.result) : null; } catch { result = null; }
          return (
            <div key={r.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <Link href={`/customers/${r.customer_id}`} className="font-medium text-sm hover:text-brand-600">
                    {nameOf(r.customer_id)}
                  </Link>
                  <span className="text-sm capitalize text-slate-500">{r.report_type}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge ${STATUS_COLORS[r.status] ?? "bg-slate-100"}`}>{STATUS_LABELS[r.status] ?? r.status}</span>
                  <button className="btn-ghost !py-1 !text-xs" onClick={() => refresh(r.id)}>Refresh</button>
                </div>
              </div>
              <div className="text-xs text-slate-400">
                {REPORT_TYPES[r.report_type]?.description ?? r.report_type} · ordered {fmtDateTime(r.created_at)} · {r.mode}
              </div>
              {result && (
                <div className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3 grid sm:grid-cols-2 gap-1">
                  {result.employer ? <div>Employer: <b>{String(result.employer)}</b></div> : null}
                  {result.monthly_income != null ? <div>Income: <b>${Number(result.monthly_income).toLocaleString()}/mo</b></div> : null}
                  <div className="sm:col-span-2 flex gap-3 text-xs mt-1">
                    <span>{result.verified_identity ? "✅" : "❌"} Identity</span>
                    <span>{result.verified_residence ? "✅" : "❌"} Residence</span>
                    <span>{result.insurance_active ? "✅" : "❌"} Insurance</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && <div className="p-6 text-sm text-slate-500">No reports match this filter.</div>}
      </div>
    </div>
  );
}
