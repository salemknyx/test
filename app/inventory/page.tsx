"use client";

import { useEffect, useState } from "react";
import { fmtMoney } from "@/lib/format";
import { VEHICLE_STATUS_COLORS, VEHICLE_STATUS_LABELS } from "@/lib/dms-format";

type Vehicle = {
  id: number;
  stock_number: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  mileage: number;
  color: string;
  cost: number | null;
  asking_price: number | null;
  status: string;
  notes: string;
};

const empty = {
  stock_number: "", vin: "", year: "", make: "", model: "", trim: "",
  mileage: "", color: "", cost: "", asking_price: "", status: "in_stock", notes: "",
};

export default function InventoryPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...empty });
  const [filter, setFilter] = useState("all");

  function load() {
    fetch("/api/vehicles").then((r) => r.json()).then((d) => setVehicles(d.vehicles));
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        year: Number(form.year),
        mileage: Number(form.mileage || 0),
        cost: form.cost ? Number(form.cost) : null,
        asking_price: form.asking_price ? Number(form.asking_price) : null,
      }),
    });
    setForm({ ...empty });
    setShowForm(false);
    load();
  }

  async function setStatus(id: number, status: string) {
    await fetch(`/api/vehicles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  const filtered = vehicles.filter((v) => filter === "all" || v.status === filter);
  const inStock = vehicles.filter((v) => v.status === "in_stock").length;
  const inventoryValue = vehicles
    .filter((v) => v.status === "in_stock")
    .reduce((sum, v) => sum + (v.asking_price ?? 0), 0);

  return (
    <div className="max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
          <p className="text-slate-500 text-sm">
            {inStock} units in stock · {fmtMoney(inventoryValue)} asking value
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>+ Add Vehicle</button>
      </div>

      {showForm && (
        <form onSubmit={create} className="card p-5 mb-6 grid md:grid-cols-4 gap-4">
          <div><label className="label">Stock # *</label><input className="input" required value={form.stock_number} onChange={(e) => setForm({ ...form, stock_number: e.target.value })} /></div>
          <div className="md:col-span-2"><label className="label">VIN</label><input className="input" maxLength={17} value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} /></div>
          <div><label className="label">Year *</label><input className="input" type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} /></div>
          <div><label className="label">Make *</label><input className="input" required value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} /></div>
          <div><label className="label">Model *</label><input className="input" required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
          <div><label className="label">Trim</label><input className="input" value={form.trim} onChange={(e) => setForm({ ...form, trim: e.target.value })} /></div>
          <div><label className="label">Color</label><input className="input" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></div>
          <div><label className="label">Mileage</label><input className="input" type="number" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} /></div>
          <div><label className="label">Cost ($)</label><input className="input" type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></div>
          <div><label className="label">Asking ($)</label><input className="input" type="number" value={form.asking_price} onChange={(e) => setForm({ ...form, asking_price: e.target.value })} /></div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {Object.entries(VEHICLE_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="md:col-span-3"><label className="label">Notes</label><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex gap-2 items-end justify-end">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Add</button>
          </div>
        </form>
      )}

      <div className="flex gap-2 mb-4">
        {["all", "in_stock", "reserved", "sold", "incoming"].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`badge !px-3 !py-1.5 ${filter === s ? "bg-brand-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}
          >
            {s === "all" ? "All" : VEHICLE_STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="card divide-y divide-slate-100">
        {filtered.map((v) => {
          const gross = v.cost != null && v.asking_price != null ? v.asking_price - v.cost : null;
          return (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="font-medium">
                  {v.year} {v.make} {v.model} {v.trim}
                  <span className="text-slate-400 font-normal"> · #{v.stock_number}</span>
                </div>
                <div className="text-sm text-slate-500">
                  {v.mileage.toLocaleString()} mi{v.color ? ` · ${v.color}` : ""}{v.vin ? ` · VIN ${v.vin.slice(-8)}` : ""}
                </div>
                {v.notes && <div className="text-xs text-slate-400 mt-0.5">{v.notes}</div>}
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="font-semibold">{fmtMoney(v.asking_price)}</div>
                  {gross != null && <div className="text-xs text-emerald-600">+{fmtMoney(gross)} gross</div>}
                </div>
                <span className={`badge ${VEHICLE_STATUS_COLORS[v.status]}`}>{VEHICLE_STATUS_LABELS[v.status]}</span>
                <select className="input !w-auto !py-1" value={v.status} onChange={(e) => setStatus(v.id, e.target.value)}>
                  {Object.entries(VEHICLE_STATUS_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <div className="p-6 text-sm text-slate-500">No vehicles match this filter.</div>}
      </div>
    </div>
  );
}
