"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { APPT_TYPE_LABELS, fmtTime } from "@/lib/format";

type Appt = {
  id: number;
  customer_id: number | null;
  title: string;
  type: string;
  starts_at: string;
  ends_at: string;
  location: string;
  status: string;
};

type CustomerOpt = { id: number; first_name: string; last_name: string };

const TYPE_BADGES: Record<string, string> = {
  test_drive: "bg-indigo-100 text-indigo-700 border-indigo-200",
  delivery: "bg-emerald-100 text-emerald-700 border-emerald-200",
  follow_up: "bg-slate-100 text-slate-600 border-slate-200",
  trade_appraisal: "bg-amber-100 text-amber-800 border-amber-200",
  f_i: "bg-violet-100 text-violet-700 border-violet-200",
  service: "bg-rose-100 text-rose-700 border-rose-200",
};

function startOfWeek(d: Date): Date {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - date.getDay());
  return date;
}

export default function CalendarPage() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [appts, setAppts] = useState<Appt[]>([]);
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    type: "test_drive",
    date: "",
    time: "10:00",
    duration: "30",
    location: "",
    customer_id: "",
  });
  const [sendConfirm, setSendConfirm] = useState(true);

  const weekEnd = useMemo(
    () => new Date(weekStart.getTime() + 7 * 86400000),
    [weekStart]
  );

  const fromIso = weekStart.toISOString();
  const toIso = weekEnd.toISOString();

  function load() {
    fetch(`/api/appointments?from=${fromIso}&to=${toIso}`)
      .then((r) => r.json())
      .then((d) => setAppts(d.appointments));
  }

  useEffect(() => {
    load();
    fetch("/api/customers").then((r) => r.json()).then((d) => setCustomers(d.customers));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromIso, toIso]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const start = new Date(`${form.date}T${form.time}`);
    await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        type: form.type,
        customer_id: form.customer_id ? Number(form.customer_id) : null,
        starts_at: start.toISOString(),
        ends_at: new Date(start.getTime() + Number(form.duration) * 60000).toISOString(),
        location: form.location,
        send_confirmation: Boolean(form.customer_id) && sendConfirm,
      }),
    });
    setShowForm(false);
    setForm({ ...form, title: "", location: "", customer_id: "" });
    load();
  }

  async function setStatus(id: number, status: string) {
    await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  async function sendReminder(a: Appt) {
    await fetch("/api/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: a.customer_id,
        appointment_id: a.id,
        template: a.type === "delivery" ? "appt_delivery_confirm" : "appt_test_drive_reminder",
      }),
    });
    load();
  }

  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * 86400000));
  const today = new Date().toDateString();

  return (
    <div className="max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
          <p className="text-slate-500 text-sm">
            {weekStart.toLocaleDateString(undefined, { month: "long", day: "numeric" })} –{" "}
            {new Date(weekEnd.getTime() - 86400000).toLocaleDateString(undefined, { month: "long", day: "numeric" })}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * 86400000))}>← Prev</button>
          <button className="btn-ghost" onClick={() => setWeekStart(startOfWeek(new Date()))}>Today</button>
          <button className="btn-ghost" onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * 86400000))}>Next →</button>
          <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>+ Appointment</button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={create} className="card p-5 mb-6 grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="label">Title *</label>
            <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="label">Type</label>
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {Object.entries(APPT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Date *</label>
            <input className="input" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div>
            <label className="label">Time *</label>
            <input className="input" type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          </div>
          <div>
            <label className="label">Duration (min)</label>
            <select className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })}>
              {["15", "30", "45", "60", "90"].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Customer</label>
            <select className="input" value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
              <option value="">— none —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label">Location</label>
            <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          {form.customer_id && (
            <label className="flex items-center gap-2 text-sm md:col-span-3 self-end pb-2">
              <input type="checkbox" checked={sendConfirm} onChange={(e) => setSendConfirm(e.target.checked)} />
              Email confirmation to customer
            </label>
          )}
          <div className="flex gap-2 justify-end items-end">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Schedule</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-7 gap-2">
        {days.map((d) => {
          const dayAppts = appts
            .filter((a) => new Date(a.starts_at).toDateString() === d.toDateString())
            .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
          return (
            <div key={d.toISOString()} className={`card p-2 min-h-40 ${d.toDateString() === today ? "ring-2 ring-brand-400" : ""}`}>
              <div className="text-xs font-semibold text-slate-500 mb-2 text-center">
                {d.toLocaleDateString(undefined, { weekday: "short" })} {d.getDate()}
              </div>
              <div className="space-y-1.5">
                {dayAppts.map((a) => (
                  <div key={a.id} className={`rounded-lg border p-1.5 text-xs ${TYPE_BADGES[a.type] ?? TYPE_BADGES.follow_up}`}>
                    <div className="font-medium leading-tight">{fmtTime(a.starts_at)}</div>
                    {a.customer_id ? (
                      <Link href={`/customers/${a.customer_id}`} className="block truncate hover:underline font-medium">
                        {a.title}
                      </Link>
                    ) : (
                      <div className="truncate">{a.title}</div>
                    )}
                    <div className="flex gap-1 mt-1">
                      {a.status === "scheduled" && (
                        <button className="text-emerald-700 hover:underline" onClick={() => setStatus(a.id, "completed")}>✓ done</button>
                      )}
                      {a.customer_id && a.status === "scheduled" && (
                        <button className="text-brand-600 hover:underline" onClick={() => sendReminder(a)}>✉️ remind</button>
                      )}
                      <button className="text-rose-600 hover:underline" onClick={() => setStatus(a.id, "cancelled")}>✕ cancel</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
