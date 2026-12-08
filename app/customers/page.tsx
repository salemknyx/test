"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { STAGE_COLORS, STAGE_LABELS, fmtMoney } from "@/lib/format";

type Customer = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  stage: string;
  vehicle_interest: string;
  monthly_budget: number | null;
};

const empty = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  stage: "new",
  vehicle_interest: "",
  trade_in: "",
  monthly_budget: "",
  credit_tier: "unknown",
  notes: "",
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...empty });
  const [query, setQuery] = useState("");

  const load = () =>
    fetch("/api/customers")
      .then((r) => r.json())
      .then((d) => setCustomers(d.customers));

  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, monthly_budget: form.monthly_budget ? Number(form.monthly_budget) : null }),
    });
    setForm({ ...empty });
    setShowForm(false);
    load();
  }

  const filtered = customers.filter((c) =>
    `${c.first_name} ${c.last_name} ${c.email}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-slate-500 text-sm">{filtered.length} in your book</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>
          + Add Customer
        </button>
      </div>

      {showForm && (
        <form onSubmit={create} className="card p-5 mb-6 grid md:grid-cols-2 gap-4">
          <div>
            <label className="label">First name *</label>
            <input className="input" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
          </div>
          <div>
            <label className="label">Last name *</label>
            <input className="input" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
          </div>
          <div>
            <label className="label">Email *</label>
            <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="label">Vehicle of interest</label>
            <input className="input" value={form.vehicle_interest} onChange={(e) => setForm({ ...form, vehicle_interest: e.target.value })} />
          </div>
          <div>
            <label className="label">Trade-in</label>
            <input className="input" value={form.trade_in} onChange={(e) => setForm({ ...form, trade_in: e.target.value })} />
          </div>
          <div>
            <label className="label">Monthly budget ($)</label>
            <input className="input" type="number" value={form.monthly_budget} onChange={(e) => setForm({ ...form, monthly_budget: e.target.value })} />
          </div>
          <div>
            <label className="label">Credit tier</label>
            <select className="input" value={form.credit_tier} onChange={(e) => setForm({ ...form, credit_tier: e.target.value })}>
              <option value="unknown">Unknown</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="subprime">Subprime</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label">Notes</label>
            <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="md:col-span-2 flex gap-2 justify-end">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Save Customer</button>
          </div>
        </form>
      )}

      <input
        className="input mb-4"
        placeholder="Search customers…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="card divide-y divide-slate-100">
        {filtered.map((c) => (
          <Link key={c.id} href={`/customers/${c.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-slate-50">
            <div className="min-w-0">
              <div className="font-medium">{c.first_name} {c.last_name}</div>
              <div className="text-sm text-slate-500 truncate">{c.email} · {c.phone}</div>
              <div className="text-xs text-slate-400 truncate mt-0.5">{c.vehicle_interest}</div>
            </div>
            <div className="text-right shrink-0">
              <span className={`badge ${STAGE_COLORS[c.stage]}`}>{STAGE_LABELS[c.stage]}</span>
              <div className="text-xs text-slate-400 mt-1">Target {fmtMoney(c.monthly_budget)}/mo</div>
            </div>
          </Link>
        ))}
        {filtered.length === 0 && <div className="p-6 text-sm text-slate-500">No customers found.</div>}
      </div>
    </div>
  );
}
