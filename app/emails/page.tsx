"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fmtDateTime } from "@/lib/format";

type Email = {
  id: number;
  customer_id: number;
  direction: "out" | "in";
  subject: string;
  body: string;
  status: string;
  created_at: string;
};

type Customer = { id: number; first_name: string; last_name: string; email: string };

export default function EmailsPage() {
  const [emails, setEmails] = useState<Email[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/emails").then((r) => r.json()).then((d) => setEmails(d.emails));
    fetch("/api/customers").then((r) => r.json()).then((d) => setCustomers(d.customers));
  }, []);

  const nameOf = (id: number) => {
    const c = customers.find((x) => x.id === id);
    return c ? `${c.first_name} ${c.last_name}` : `Customer #${id}`;
  };

  const threads = emails.reduce<Record<string, Email[]>>((acc, e) => {
    const key = `${e.customer_id}:${e.subject.split("Re: ").pop()}`;
    (acc[key] ??= []).push(e);
    return acc;
  }, {});

  const threadList = Object.values(threads);
  const selected = selectedId
    ? threadList.find((t) => t[0].customer_id === selectedId)
    : null;

  return (
    <div className="max-w-6xl flex gap-6">
      <div className="w-80 shrink-0">
        <h1 className="text-2xl font-bold tracking-tight mb-4">Email</h1>
        <div className="card divide-y divide-slate-100">
          {threadList.map((t) => {
            const last = t[t.length - 1];
            return (
              <button
                key={t[0].customer_id + last.subject}
                onClick={() => setSelectedId(t[0].customer_id)}
                className={`w-full text-left p-4 ${selectedId === t[0].customer_id ? "bg-brand-50" : "hover:bg-slate-50"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm truncate">{nameOf(t[0].customer_id)}</span>
                  <span className="text-xs text-slate-400 shrink-0">{fmtDateTime(last.created_at)}</span>
                </div>
                <div className="text-sm text-slate-500 truncate">{last.subject}</div>
                <div className="text-xs text-slate-400 truncate">{t.length} message{t.length > 1 ? "s" : ""}</div>
              </button>
            );
          })}
          {threadList.length === 0 && <div className="p-4 text-sm text-slate-500">No email yet.</div>}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        {selected ? (
          <>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{nameOf(selected[0].customer_id)}</h2>
              <Link href={`/customers/${selected[0].customer_id}`} className="btn-ghost !py-1 !text-xs">
                Open customer →
              </Link>
            </div>
            <div className="card divide-y divide-slate-100 mb-4">
              {selected.map((m) => (
                <div key={m.id} className="p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className={`badge ${m.direction === "out" ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-600"}`}>
                      {m.direction === "out" ? "→ You" : "← Customer"}
                    </span>
                    <span className="text-xs text-slate-400">{fmtDateTime(m.created_at)}</span>
                  </div>
                  <div className="font-medium text-sm mt-1">{m.subject}</div>
                  <p className="text-sm text-slate-600 whitespace-pre-wrap mt-1">{m.body}</p>
                </div>
              ))}
            </div>
            <ComposeInline customerId={selected[0].customer_id} customerName={nameOf(selected[0].customer_id)} />
          </>
        ) : (
          <div className="h-full flex items-center justify-center text-slate-400 text-sm">
            Select a conversation to read and reply.
          </div>
        )}
      </div>
    </div>
  );
}

function ComposeInline({ customerId, customerName }: { customerId: number; customerName: string }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    const res = await fetch("/api/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: customerId, subject, body }),
    });
    if (res.ok) {
      setSubject("");
      setBody("");
      window.location.reload();
    }
    setSending(false);
  }

  return (
    <form onSubmit={send} className="card p-5 space-y-3">
      <div className="text-sm text-slate-500">Reply to {customerName}</div>
      <input className="input" placeholder="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
      <textarea className="input" rows={4} placeholder="Message…" required value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="btn-primary" disabled={sending}>{sending ? "Sending…" : "Send"}</button>
    </form>
  );
}
