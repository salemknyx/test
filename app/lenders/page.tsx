"use client";

import { useEffect, useState } from "react";
import { fmtMoney } from "@/lib/format";

type Lender = {
  id: number;
  name: string;
  portal_url: string;
  contact_email: string;
  min_monthly_income: number | null;
  min_down_pct: number | null;
  max_term_months: number | null;
  active: number;
  notes: string;
};

const empty = {
  name: "", portal_url: "", contact_email: "",
  min_monthly_income: "", min_down_pct: "", max_term_months: "", notes: "",
};

export default function LendersPage() {
  const [lenders, setLenders] = useState<Lender[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...empty });

  function load() {
    fetch("/api/lenders").then((r) => r.json()).then((d) => setLenders(d.lenders));
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/lenders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        portal_url: form.portal_url,
        contact_email: form.contact_email,
        min_monthly_income: form.min_monthly_income ? Number(form.min_monthly_income) : null,
        min_down_pct: form.min_down_pct ? Number(form.min_down_pct) : null,
        max_term_months: form.max_term_months ? Number(form.max_term_months) : null,
        notes: form.notes,
      }),
    });
    setForm({ ...empty });
    setShowForm(false);
    load();
  }

  async function toggle(l: Lender) {
    await fetch("/api/lenders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lender_id: l.id, active: !l.active }),
    });
    load();
  }

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lenders</h1>
          <p className="text-slate-500 text-sm">
            Deal submissions are checked against each lender&apos;s TurboPass-verified income, down, and term requirements
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>+ Add Lender</button>
      </div>

      {showForm && (
        <form onSubmit={create} className="card p-5 mb-6 grid md:grid-cols-3 gap-4">
          <div><label className="label">Name *</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Portal URL</label><input className="input" value={form.portal_url} onChange={(e) => setForm({ ...form, portal_url: e.target.value })} /></div>
          <div><label className="label">Contact email</label><input className="input" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
          <div><label className="label">Min monthly income ($)</label><input className="input" type="number" value={form.min_monthly_income} onChange={(e) => setForm({ ...form, min_monthly_income: e.target.value })} /></div>
          <div><label className="label">Min down + trade (% of price)</label><input className="input" type="number" value={form.min_down_pct} onChange={(e) => setForm({ ...form, min_down_pct: e.target.value })} /></div>
          <div><label className="label">Max term (months)</label><input className="input" type="number" value={form.max_term_months} onChange={(e) => setForm({ ...form, max_term_months: e.target.value })} /></div>
          <div className="md:col-span-2"><label className="label">Notes</label><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex gap-2 items-end justify-end">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Add</button>
          </div>
        </form>
      )}

      <div className="card divide-y divide-slate-100">
        {lenders.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="font-medium">
                {l.name}
                {!l.active && <span className="badge bg-slate-100 text-slate-500 ml-2">inactive</span>}
              </div>
              <div className="text-sm text-slate-500">
                Min income {fmtMoney(l.min_monthly_income)}/mo · Min down+trade {l.min_down_pct ?? 0}% · Max term {l.max_term_months ?? "—"} mo
              </div>
              {l.notes && <div className="text-xs text-slate-400 mt-0.5">{l.notes}</div>}
            </div>
            <div className="flex items-center gap-2">
              {l.portal_url && (
                <a className="btn-ghost !py-1" href={l.portal_url} target="_blank" rel="noreferrer">Portal ↗</a>
              )}
              <button className={l.active ? "btn-ghost !py-1" : "btn-primary !py-1"} onClick={() => toggle(l)}>
                {l.active ? "Deactivate" : "Activate"}
              </button>
            </div>
          </div>
        ))}
        {lenders.length === 0 && <div className="p-6 text-sm text-slate-500">No lenders yet.</div>}
      </div>
    </div>
  );
}
