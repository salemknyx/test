"use client";

import { useEffect, useState } from "react";

type Settings = {
  mode: "real" | "mock";
  organization_uuid: string;
  webhook_url: string;
  smtp_configured: boolean;
  token_set: boolean;
};

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [token, setToken] = useState("");
  const [orgUuid, setOrgUuid] = useState("");
  const [webhook, setWebhook] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [verifyResult, setVerifyResult] = useState<{ ok: boolean; detail: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d: Settings) => {
        setS(d);
        setOrgUuid(d.organization_uuid ?? "");
        setWebhook(d.webhook_url ?? "http://localhost:3000/api/turbopass/webhook");
      });
  }, []);

  async function save(verify: boolean) {
    setSaving(true);
    setMessage("");
    setVerifyResult(null);
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: token || undefined,
        organization_uuid: orgUuid,
        webhook_url: webhook,
        verify,
      }),
    });
    const out = await res.json();
    if (res.ok) {
      setMessage("Saved.");
      if (out.verification) setVerifyResult(out.verification);
      setToken("");
      const fresh = await fetch("/api/settings").then((r) => r.json());
      setS(fresh);
    } else {
      setMessage(out.error ?? "Save failed");
    }
    setSaving(false);
  }

  if (!s) return <div className="text-slate-500">Loading…</div>;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight mb-1">Settings</h1>
      <p className="text-slate-500 text-sm mb-6">Connect your TurboPass partner account and email sending.</p>

      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">TurboPass Partner API</h2>
          <span className={`badge ${s.mode === "real" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
            {s.mode === "real" ? "● Live mode" : "● Mock mode"}
          </span>
        </div>
        <p className="text-sm text-slate-500 mb-4">
          {s.mode === "real"
            ? "Reports are ordered against the live TurboPass Partner API (app.turbopasspoi.com/api/v2)."
            : "No access token set — report orders are simulated end-to-end so you can demo the full workflow. Add your personal access token to go live."}
        </p>

        <div className="space-y-4">
          <div>
            <label className="label">Personal access token {s.token_set && <span className="text-emerald-600 normal-case">(set)</span>}</label>
            <input
              className="input"
              type="password"
              placeholder={s.token_set ? "•••••••• (leave blank to keep)" : "TURBOPASS_ACCESS_TOKEN"}
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Organization UUID</label>
            <input className="input" value={orgUuid} onChange={(e) => setOrgUuid(e.target.value)} placeholder="e.g. 4ea91a1d-ee03-3a1a-9867-1e60b178a2cc" />
          </div>
          <div>
            <label className="label">Webhook URL (sent with each report order)</label>
            <input className="input" value={webhook} onChange={(e) => setWebhook(e.target.value)} />
            <p className="text-xs text-slate-400 mt-1">
              Point this at <code>/api/turbopass/webhook</code> on your public deployment so TurboPass pushes status updates.
            </p>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={saving} onClick={() => save(false)}>{saving ? "Saving…" : "Save"}</button>
            <button className="btn-ghost" disabled={saving} onClick={() => save(true)}>Save &amp; verify connection</button>
          </div>
          {message && <p className={`text-sm ${verifyResult && !verifyResult.ok ? "text-rose-600" : "text-emerald-600"}`}>{message}</p>}
          {verifyResult && (
            <p className={`text-sm ${verifyResult.ok ? "text-emerald-600" : "text-rose-600"}`}>{verifyResult.detail}</p>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold mb-2">Email (SMTP)</h2>
        <p className="text-sm text-slate-500">
          {s.smtp_configured
            ? "SMTP is configured — emails are really sent."
            : "No SMTP configured — emails are logged to the customer's thread but not delivered. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in your environment (see .env.example)."}
        </p>
      </div>
    </div>
  );
}
