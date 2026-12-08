"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  APPT_TYPE_LABELS,
  DOC_TYPE_LABELS,
  STAGE_COLORS,
  STAGE_LABELS,
  STAGE_ORDER,
  STATUS_COLORS,
  STATUS_LABELS,
  fmtBytes,
  fmtDateTime,
  fmtMoney,
} from "@/lib/format";
import { DEAL_STATUS_COLORS, DEAL_STATUS_LABELS, DEAL_TYPE_LABELS } from "@/lib/dms-format";

type Detail = {
  customer: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    stage: string;
    vehicle_interest: string;
    trade_in: string;
    monthly_budget: number | null;
    credit_tier: string;
    notes: string;
  };
  emails: Array<{ id: number; direction: string; subject: string; body: string; status: string; created_at: string }>;
  appointments: Array<{ id: number; title: string; type: string; starts_at: string; status: string }>;
  files: Array<{ id: number; filename: string; doc_type: string; size: number; uploaded_at: string }>;
  turbopass: Array<{ id: number; uuid: string; report_type: string; status: string; mode: string; result: string; created_at: string }>;
  activities: Array<{ id: number; kind: string; detail: string; created_at: string }>;
  deals: Array<{
    id: number;
    deal_type: string;
    selling_price: number | null;
    down_payment: number | null;
    trade_value: number | null;
    term_months: number | null;
    apr: number | null;
    monthly_payment: number | null;
    lender: string;
    status: string;
    stock_number: string | null;
    v_year: number | null;
    v_make: string | null;
    v_model: string | null;
  }>;
  submissions: Array<{
    id: number;
    deal_id: number;
    lender_name: string;
    income_source: string;
    verified_income: number | null;
    status: string;
    response_notes: string | null;
    created_at: string;
  }>;
  verifiedIncome: { reportId: number; reportType: string; monthlyIncome: number | null; employer: string | null; completedAt: string } | null;
  stages: string[];
};

type TemplatePick = {
  key: string;
  label: string;
  audience: string;
  description: string;
  rendered_subject: string | null;
  rendered_body: string | null;
};

const TABS = ["Email", "Files", "TurboPass", "Appointments", "Deals", "Activity"] as const;

export default function CustomerPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [data, setData] = useState<Detail | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Email");
  const [compose, setCompose] = useState({ subject: "", body: "" });
  const [sending, setSending] = useState(false);
  const [reportType, setReportType] = useState("banking");
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [appt, setAppt] = useState({ title: "", type: "test_drive", starts_at: "", location: "" });
  const [templates, setTemplates] = useState<TemplatePick[]>([]);
  const [followUp, setFollowUp] = useState({ enabled: false, when: "" });
  const [sendConfirm, setSendConfirm] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");

  const load = useCallback(() => {
    fetch(`/api/customers/${id}`)
      .then((r) => r.json())
      .then(setData);
  }, [id]);

  useEffect(() => {
    load();
    fetch(`/api/emails/templates?customer_id=${id}`)
      .then((r) => r.json())
      .then((d) => setTemplates(d.templates ?? []));
  }, [load, id]);

  if (!data?.customer) return <div className="text-slate-500">Loading…</div>;
  const c = data.customer;

  async function patch(body: Record<string, unknown>) {
    await fetch(`/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    load();
  }

  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    const res = await fetch("/api/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: id, ...compose }),
    });
    if (res.ok) {
      if (followUp.enabled && followUp.when) {
        const start = new Date(followUp.when);
        await fetch("/api/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_id: id,
            title: `Follow up: ${c?.first_name ?? "customer"} (after email)`,
            type: "follow_up",
            starts_at: start.toISOString(),
            ends_at: new Date(start.getTime() + 900000).toISOString(),
            location: "Phone / email",
          }),
        });
      }
      setCompose({ subject: "", body: "" });
      setFollowUp({ enabled: false, when: "" });
      load();
    }
    setSending(false);
  }

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadMsg("");
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("customer_id", String(id));
      fd.append("file", file);
      const res = await fetch("/api/files", { method: "POST", body: fd });
      if (!res.ok) {
        const err = await res.json();
        setUploadMsg(err.error ?? "Upload failed");
      }
    }
    load();
  }

  async function orderReport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/turbopass/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: id, report_type: reportType, last4_ssn: last4 }),
    });
    if (res.ok) {
      setLast4("");
      load();
    }
    setBusy(false);
  }

  async function refreshReport(reportId: number) {
    await fetch("/api/turbopass/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_report_id: reportId }),
    });
    load();
  }

  async function forceComplete(reportId: number) {
    await fetch("/api/turbopass/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force_complete_report_id: reportId }),
    });
    load();
  }

  async function schedule(e: React.FormEvent) {
    e.preventDefault();
    if (!appt.title || !appt.starts_at) return;
    const start = new Date(appt.starts_at);
    await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: id,
        title: appt.title,
        type: appt.type,
        starts_at: start.toISOString(),
        ends_at: new Date(start.getTime() + 1800000).toISOString(),
        location: appt.location,
        send_confirmation: sendConfirm,
      }),
    });
    setAppt({ title: "", type: "test_drive", starts_at: "", location: "" });
    load();
  }

  return (
    <div className="max-w-5xl">
      <Link href="/customers" className="text-sm text-slate-500 hover:text-brand-600 mb-3 inline-block">← All customers</Link>

      <div className="card p-5 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{c.first_name} {c.last_name}</h1>
            <p className="text-sm text-slate-500 mt-0.5">{c.email} · {c.phone}</p>
            <p className="text-sm text-slate-600 mt-2">Interested in: <span className="font-medium">{c.vehicle_interest || "—"}</span></p>
            {c.trade_in && <p className="text-sm text-slate-600">Trade: {c.trade_in}</p>}
            <p className="text-sm text-slate-600">Target payment: {fmtMoney(c.monthly_budget)}/mo · Credit: {c.credit_tier}</p>
            {c.notes && <p className="text-sm text-slate-500 mt-2 italic">{c.notes}</p>}
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className={`badge ${STAGE_COLORS[c.stage]}`}>{STAGE_LABELS[c.stage]}</span>
            <select className="input" value={c.stage} onChange={(e) => patch({ stage: e.target.value })}>
              {STAGE_ORDER.map((s) => (
                <option key={s} value={s}>{STAGE_LABELS[s]}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex gap-1 border-b border-slate-200 mb-5">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg -mb-px border-b-2 ${
              tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Email" && (
        <div className="space-y-4">
          <div className="card divide-y divide-slate-100">
            {data.emails.map((m) => (
              <div key={m.id} className="p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className={`badge ${m.direction === "out" ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-600"}`}>
                    {m.direction === "out" ? "→ Sent" : "← Received"}
                  </span>
                  <span className="text-xs text-slate-400">{fmtDateTime(m.created_at)}</span>
                </div>
                <div className="font-medium text-sm mt-1">{m.subject}</div>
                <p className="text-sm text-slate-600 whitespace-pre-wrap mt-1">{m.body}</p>
                <div className="text-xs text-slate-400 mt-1">{m.status}</div>
              </div>
            ))}
            {data.emails.length === 0 && <div className="p-4 text-sm text-slate-500">No emails yet.</div>}
          </div>

          <div className="card p-5">
            <p className="label">Ready-to-go templates (click to load into compose)</p>
            <div className="grid md:grid-cols-2 gap-2 mb-4">
              {[["New leads", "new_lead"], ["Sales customers", "sales_customer"]].map(([groupLabel, audience]) => (
                <div key={audience}>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">{groupLabel}</p>
                  <div className="space-y-1.5">
                    {templates
                      .filter((t) => t.audience === audience)
                      .map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          title={t.description}
                          onClick={() =>
                            setCompose({
                              subject: t.rendered_subject ?? "",
                              body: t.rendered_body ?? "",
                            })
                          }
                          className="w-full text-left rounded-lg border border-slate-200 px-3 py-2 hover:border-brand-400 hover:bg-brand-50 transition-colors"
                        >
                          <div className="text-sm font-medium">{t.label}</div>
                          <div className="text-xs text-slate-400 truncate">{t.description}</div>
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendEmail} className="space-y-3">
              <div>
                <label className="label">Subject</label>
                <input className="input" value={compose.subject} onChange={(e) => setCompose({ ...compose, subject: e.target.value })} required />
              </div>
              <div>
                <label className="label">Message</label>
                <textarea className="input" rows={4} value={compose.body} onChange={(e) => setCompose({ ...compose, body: e.target.value })} required />
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={followUp.enabled}
                    onChange={(e) => setFollowUp({ ...followUp, enabled: e.target.checked })}
                  />
                  Also schedule a calendar follow-up for this customer
                </label>
                {followUp.enabled && (
                  <input
                    className="input mt-2"
                    type="datetime-local"
                    value={followUp.when}
                    onChange={(e) => setFollowUp({ ...followUp, when: e.target.value })}
                    required
                  />
                )}
              </div>
              <button className="btn-primary" disabled={sending}>{sending ? "Sending…" : "Send Email"}</button>
            </form>
          </div>
        </div>
      )}

      {tab === "Files" && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files); }}
            onClick={() => fileInput.current?.click()}
            className={`card p-8 text-center cursor-pointer border-2 border-dashed transition-colors ${
              dragging ? "border-brand-500 bg-brand-50" : "border-slate-300 hover:border-brand-400"
            }`}
          >
            <div className="text-3xl mb-2">📎</div>
            <p className="text-sm font-medium">Drop deal documents here or click to browse</p>
            <p className="text-xs text-slate-500 mt-1">License, insurance, paystub, bank statements, credit app · max 25MB</p>
            <input ref={fileInput} type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
          </div>
          {uploadMsg && <p className="text-sm text-rose-600">{uploadMsg}</p>}
          <div className="card divide-y divide-slate-100">
            {data.files.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{f.filename}</div>
                  <div className="text-xs text-slate-400">{DOC_TYPE_LABELS[f.doc_type] ?? f.doc_type} · {fmtBytes(f.size)} · {fmtDateTime(f.uploaded_at)}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <a className="btn-ghost !py-1" href={`/api/files/${f.id}`} target="_blank" rel="noreferrer">View</a>
                  <button
                    className="btn-danger !py-1"
                    onClick={async () => { await fetch(`/api/files/${f.id}`, { method: "DELETE" }); load(); }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {data.files.length === 0 && <div className="p-4 text-sm text-slate-500">No documents uploaded yet.</div>}
          </div>
        </div>
      )}

      {tab === "TurboPass" && (
        <div className="space-y-4">
          <form onSubmit={orderReport} className="card p-5 flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-48">
              <label className="label">Report type</label>
              <select className="input" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                {["banking", "paystub", "employment", "identity", "residence", "insurance"].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="w-32">
              <label className="label">Last 4 SSN</label>
              <input className="input" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))} />
            </div>
            <button className="btn-primary" disabled={busy}>{busy ? "Ordering…" : "Order TurboPass Report"}</button>
          </form>

          <div className="card divide-y divide-slate-100">
            {data.turbopass.map((r) => {
              let result: Record<string, unknown> | null = null;
              try { result = r.result ? JSON.parse(r.result) : null; } catch { result = null; }
              return (
                <div key={r.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium capitalize">{r.report_type} report</div>
                    <div className="flex items-center gap-2">
                      <span className={`badge ${STATUS_COLORS[r.status] ?? "bg-slate-100"}`}>{STATUS_LABELS[r.status] ?? r.status}</span>
                      <span className="badge bg-slate-100 text-slate-500">{r.mode}</span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400">UUID {r.uuid} · ordered {fmtDateTime(r.created_at)}</div>
                  {result && (
                    <div className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3">
                      {result.employer ? <div>Employer: <b>{String(result.employer)}</b></div> : null}
                      {result.monthly_income != null ? <div>Verified income: <b>${Number(result.monthly_income).toLocaleString()}/mo</b></div> : null}
                      {result.employment_status ? <div>Employment: {String(result.employment_status)} ({String(result.job_type)})</div> : null}
                      <div className="flex gap-3 mt-1 text-xs">
                        <span>{result.verified_identity ? "✅" : "❌"} Identity</span>
                        <span>{result.verified_residence ? "✅" : "❌"} Residence</span>
                        <span>{result.insurance_active ? "✅" : "❌"} Insurance</span>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button className="btn-ghost !py-1 !text-xs" onClick={() => refreshReport(r.id)}>Refresh status</button>
                    {r.mode === "mock" && r.status !== "report_completed" && (
                      <button className="btn-ghost !py-1 !text-xs" onClick={() => forceComplete(r.id)}>Simulate customer completing</button>
                    )}
                  </div>
                </div>
              );
            })}
            {data.turbopass.length === 0 && (
              <div className="p-4 text-sm text-slate-500">No TurboPass reports ordered yet.</div>
            )}
          </div>
        </div>
      )}

      {tab === "Appointments" && (
        <div className="space-y-4">
          <form onSubmit={schedule} className="card p-5 grid md:grid-cols-4 gap-4 items-end">
            <div className="md:col-span-2">
              <label className="label">Title *</label>
              <input className="input" value={appt.title} onChange={(e) => setAppt({ ...appt, title: e.target.value })} required />
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={appt.type} onChange={(e) => setAppt({ ...appt, type: e.target.value })}>
                {Object.entries(APPT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">When *</label>
              <input className="input" type="datetime-local" value={appt.starts_at} onChange={(e) => setAppt({ ...appt, starts_at: e.target.value })} required />
            </div>
            <div className="md:col-span-3">
              <label className="label">Location</label>
              <input className="input" value={appt.location} onChange={(e) => setAppt({ ...appt, location: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-4">
              <input type="checkbox" checked={sendConfirm} onChange={(e) => setSendConfirm(e.target.checked)} />
              Email confirmation to customer ({appt.type === "delivery" ? "delivery details" : "test drive details"})
            </label>
            <button className="btn-primary">Schedule</button>
          </form>
          <div className="card divide-y divide-slate-100">
            {data.appointments.map((a) => (
              <div key={a.id} className="flex items-center justify-between p-4 text-sm">
                <div>
                  <div className="font-medium">{a.title}</div>
                  <div className="text-xs text-slate-400">{APPT_TYPE_LABELS[a.type] ?? a.type} · {fmtDateTime(a.starts_at)}</div>
                </div>
                <span className="badge bg-blue-100 text-blue-700">{a.status}</span>
              </div>
            ))}
            {data.appointments.length === 0 && <div className="p-4 text-sm text-slate-500">Nothing scheduled.</div>}
          </div>
        </div>
      )}

      {tab === "Deals" && (
        <div className="space-y-4">
          {data.verifiedIncome && (
            <div className="card p-4 flex flex-wrap items-center gap-3 text-sm">
              <span className="badge bg-emerald-100 text-emerald-700">TurboPass verified</span>
              <span className="font-medium">
                {data.verifiedIncome.reportType} report
                {data.verifiedIncome.monthlyIncome != null &&
                  ` · ${fmtMoney(data.verifiedIncome.monthlyIncome)}/mo verified income`}
                {data.verifiedIncome.employer && ` · ${data.verifiedIncome.employer}`}
              </span>
            </div>
          )}

          {data.deals.length === 0 && (
            <div className="card p-4 text-sm text-slate-500">
              No deals yet. Create one from the <Link href="/deals" className="text-brand-600 hover:underline">Deals</Link> page.
            </div>
          )}

          {data.deals.map((d) => (
            <div key={d.id} className="card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">
                  {d.v_year ?? ""} {d.v_make ?? ""} {d.v_model ?? ""} {d.stock_number ? `(Stock ${d.stock_number})` : ""}
                </div>
                <div className="flex items-center gap-2">
                  <span className="badge bg-slate-100 text-slate-600">{DEAL_TYPE_LABELS[d.deal_type] ?? d.deal_type}</span>
                  <span className={`badge ${DEAL_STATUS_COLORS[d.status] ?? "bg-slate-100 text-slate-600"}`}>
                    {DEAL_STATUS_LABELS[d.status] ?? d.status}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div><div className="text-xs text-slate-400">Selling Price</div>{fmtMoney(d.selling_price)}</div>
                <div><div className="text-xs text-slate-400">Down + Trade</div>{fmtMoney((d.down_payment ?? 0) + (d.trade_value ?? 0))}</div>
                <div><div className="text-xs text-slate-400">Payment</div>{fmtMoney(d.monthly_payment)}/mo</div>
                <div><div className="text-xs text-slate-400">Lender</div>{d.lender || "—"}</div>
              </div>
              {data.submissions.filter((x) => x.deal_id === d.id).length > 0 && (
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Lender submissions</div>
                  {data.submissions.filter((x) => x.deal_id === d.id).map((x) => (
                    <div key={x.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{x.lender_name}</span>
                      <span className={`badge ${x.status === "approved" || x.status === "funded" ? "bg-emerald-100 text-emerald-700" : x.status === "declined" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                        {x.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        via TurboPass {x.income_source}
                        {x.verified_income != null && ` · ${fmtMoney(x.verified_income)}/mo verified`}
                      </span>
                      {x.response_notes && <span className="text-xs text-slate-500 italic">“{x.response_notes}”</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "Activity" && (
        <div className="card divide-y divide-slate-100">
          {data.activities.map((a) => (
            <div key={a.id} className="flex items-center gap-3 p-4 text-sm">
              <span className="badge bg-slate-100 text-slate-600 capitalize w-24 justify-center">{a.kind}</span>
              <span className="flex-1">{a.detail}</span>
              <span className="text-xs text-slate-400">{fmtDateTime(a.created_at)}</span>
            </div>
          ))}
          {data.activities.length === 0 && <div className="p-4 text-sm text-slate-500">No activity yet.</div>}
        </div>
      )}
    </div>
  );
}
