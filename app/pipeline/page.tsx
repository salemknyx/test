"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { STAGE_COLORS, STAGE_LABELS, STAGE_ORDER, fmtMoney } from "@/lib/format";

type Customer = {
  id: number;
  first_name: string;
  last_name: string;
  vehicle_interest: string;
  trade_in: string;
  monthly_budget: number | null;
  stage: string;
};

export default function PipelinePage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dragId, setDragId] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  const load = () =>
    fetch("/api/customers")
      .then((r) => r.json())
      .then((d) => setCustomers(d.customers));

  useEffect(() => {
    load();
  }, []);

  async function moveStage(id: number, stage: string) {
    setCustomers((cs) => cs.map((c) => (c.id === id ? { ...c, stage } : c)));
    await fetch(`/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    load();
  }

  return (
    <div className="max-w-[1600px]">
      <h1 className="text-2xl font-bold tracking-tight mb-1">Pipeline</h1>
      <p className="text-slate-500 mb-6 text-sm">Drag a customer card between stages to update the deal.</p>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGE_ORDER.map((stage) => {
          const inStage = customers.filter((c) => c.stage === stage);
          return (
            <div
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(stage);
              }}
              onDragLeave={() => setDragOver((s) => (s === stage ? null : s))}
              onDrop={() => {
                if (dragId != null) moveStage(dragId, stage);
                setDragId(null);
                setDragOver(null);
              }}
              className={`w-64 shrink-0 rounded-xl p-3 transition-colors ${
                dragOver === stage ? "bg-brand-50 ring-2 ring-brand-300" : "bg-slate-100/70"
              }`}
            >
              <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-sm font-semibold">{STAGE_LABELS[stage]}</span>
                <span className={`badge ${STAGE_COLORS[stage]}`}>{inStage.length}</span>
              </div>
              <div className="space-y-2">
                {inStage.map((c) => (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={() => setDragId(c.id)}
                    className="card p-3 cursor-grab active:cursor-grabbing hover:border-brand-300"
                  >
                    <Link href={`/customers/${c.id}`} className="font-medium text-sm hover:text-brand-600">
                      {c.first_name} {c.last_name}
                    </Link>
                    <div className="text-xs text-slate-500 mt-1 truncate">{c.vehicle_interest || "No vehicle yet"}</div>
                    {c.monthly_budget != null && (
                      <div className="text-xs text-slate-400 mt-0.5">Target {fmtMoney(c.monthly_budget)}/mo</div>
                    )}
                    {c.trade_in && (
                      <div className="text-xs text-slate-400 mt-0.5 truncate">Trade: {c.trade_in}</div>
                    )}
                  </div>
                ))}
                {inStage.length === 0 && (
                  <div className="text-xs text-slate-400 text-center py-6">Drop here</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
