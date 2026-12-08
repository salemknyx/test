"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Dashboard", icon: "📊" },
  { href: "/pipeline", label: "Pipeline", icon: "🚗" },
  { href: "/customers", label: "Customers", icon: "👥" },
  { href: "/inventory", label: "Inventory", icon: "🚙" },
  { href: "/deals", label: "Deals", icon: "💰" },
  { href: "/lenders", label: "Lenders", icon: "🏦" },
  { href: "/emails", label: "Email", icon: "✉️" },
  { href: "/calendar", label: "Calendar", icon: "📅" },
  { href: "/turbopass", label: "TurboPass", icon: "🛡️" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-16 lg:w-56 shrink-0 border-r border-slate-200 bg-white flex flex-col">
      <div className="flex items-center gap-2 px-4 h-14 border-b border-slate-200">
        <span className="text-xl">🏁</span>
        <span className="hidden lg:block font-semibold tracking-tight">Showroom</span>
      </div>
      <nav className="flex-1 py-3">
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 mx-2 px-3 py-2 rounded-lg text-sm font-medium mb-0.5 ${
                active ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{item.icon}</span>
              <span className="hidden lg:block">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-3 text-xs text-slate-400 hidden lg:block">
        TurboPass connected via Partner API
      </div>
    </aside>
  );
}
