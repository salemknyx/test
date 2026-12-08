"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  APPT_TYPE_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  STAGE_COLORS,
  STAGE_LABELS,
  fmtDateTime,
  fmtTime,
} from "@/lib/format";

type Dash = {
  counts: Record<string, number>;
  recent: Array<{
    id: number;
    first_name: string;
    last_name: string;
    stage: string;
    vehicle_interest: string;
    updated_at: string;
  }>;
  upcoming: Array<{
    id: number;
    customer_id: number | null;
    title: string;
    type: string;
    starts_at: string;
  }>;
  pendingReports: Array<{
    id: number;
    customer_id: number;
    report_type: string;
    status: string;
    created_at: string;
  }>;
  stats: {
    active_deals: number;
    sold: number;
    docs_needed: number;
    verifications_pending: number;
    units_in_stock: number;
    inventory_value: number;
    deals_pending_funding: number;
  };
};

export default function DashboardPage() {
  const [data, setData] = useState<Dash | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setData);
  }, []);

  if (!data) return <div className="text-slate-500">Loading…</div>;

  const fmtMoney = (n: number) =>
    "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });

  const cards = [
    { label: "Active Deals", value: data.stats.active_deals, href: "/pipeline" },
    { label: "Pending Funding", value: data.stats.deals_pending_funding, href: "/deals" },
    { label: "Units In Stock", value: data.stats.units_in_stock, href: "/inventory" },
    { label: "Inventory Value", value: fmtMoney(data.stats.inventory_value), href: "/inventory" },
    { label: "Sold This Month", value: data.stats.sold, href: "/pipeline" },
    { label: "Docs Needed", value: data.stats.docs_needed, href: "/customers" },
    { label: "Verifications Pending", value: data.stats.verifications_pending, href: "/turbopass" },
  ];

  return (
    <div className="max-w-6xl">
      <h1 className="text-2xl font-bold tracking-tight mb-1">Good selling today 👋</h1>
      <p className="text-slate-500 mb-6 text-sm">Your pipeline, calendar, and verifications at a glance.</p>

      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4 mb-8">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card p-4 hover:border-brand-400 transition-colors">
            <div className="text-3xl font-bold">{c.value}</div>
            <div className="text-xs text-slate-500 mt-1">{c.label}</div>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-3">Today &amp; This Week</h2>
          {data.upcoming.length === 0 ? (
            <p className="text-sm text-slate-500">No appointments scheduled.</p>
          ) : (
            <ul className="space-y-3">
              {data.upcoming.map((a) => (
                <li key={a.id} className="flex items-start gap-3 text-sm">
                  <div className="w-14 shrink-0 text-slate-500">{fmtTime(a.starts_at)}</div>
                  <div className="min-w-0">
                    <Link href={`/customers/${a.customer_id}`} className="font-medium hover:text-brand-600 block truncate">
                      {a.title}
                    </Link>
                    <span className="text-xs text-slate-400">
                      {APPT_TYPE_LABELS[a.type] ?? a.type} · {fmtDateTime(a.starts_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link href="/calendar" className="text-sm text-brand-600 hover:underline mt-4 inline-block">
            Open calendar →
          </Link>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold mb-3">TurboPass In Flight</h2>
          {data.pendingReports.length === 0 ? (
            <p className="text-sm text-slate-500">No verifications pending. 🎉</p>
          ) : (
            <ul className="space-y-3">
              {data.pendingReports.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link href={`/customers/${r.customer_id}`} className="font-medium hover:text-brand-600 truncate">
                    Customer #{r.customer_id} · {r.report_type}
                  </Link>
                  <span className={`badge ${STATUS_COLORS[r.status]} whitespace-nowrap`}>
                    {STATUS_LABELS[r.status] ?? r.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/turbopass" className="text-sm text-brand-600 hover:underline mt-4 inline-block">
            All reports →
          </Link>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold mb-3">Recently Touched</h2>
          <ul className="space-y-3">
            {data.recent.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                <Link href={`/customers/${c.id}`} className="font-medium hover:text-brand-600 truncate">
                  {c.first_name} {c.last_name}
                </Link>
                <span className={`badge ${STAGE_COLORS[c.stage]}`}>{STAGE_LABELS[c.stage]}</span>
              </li>
            ))}
          </ul>
          <Link href="/customers" className="text-sm text-brand-600 hover:underline mt-4 inline-block">
            All customers →
          </Link>
        </div>
      </div>
    </div>
  );
}
