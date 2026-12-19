"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  Boxes,
  CalendarClock,
  FileText,
  LayoutDashboard,
  Menu,
  Pill,
  Receipt,
  ScanLine,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  X,
} from "lucide-react";

// Icons are picked here by name, because the server layout cannot pass components.
const ICONS = {
  dashboard: LayoutDashboard,
  pos: ShoppingCart,
  sales: Receipt,
  medicines: Pill,
  expiry: CalendarClock,
  scan: ScanLine,
  purchases: Boxes,
  suppliers: Truck,
  categories: Tags,
  prescriptions: FileText,
  reports: BarChart3,
  users: Users,
  logs: Activity,
};
export type IconName = keyof typeof ICONS;
export type NavItem = { href: string; label: string; icon: IconName };

export function AppShell({ items, footer, children }: { items: NavItem[]; footer: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition duration-150 ${
              active
                ? "bg-teal-500 text-white shadow-lg shadow-teal-900/40"
                : "text-white/85 hover:translate-x-1 hover:bg-white/15 hover:text-white"
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 transition duration-150 group-hover:scale-110 ${active ? "text-white" : "text-teal-300"}`}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="mb-6 flex items-center gap-3 px-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 shadow-inner ring-1 ring-teal-300/40">
        <Pill className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-base font-extrabold leading-tight text-white">Smart Pharmacy</p>
        <p className="text-xs text-white/70">Management System</p>
      </div>
    </div>
  );

  const asideClass =
    "flex flex-col overflow-y-auto bg-gradient-to-b from-slate-900 via-slate-900 to-teal-950 p-4 text-white";

  return (
    <div className="flex min-h-screen flex-1">
      {/* Desktop sidebar */}
      <aside className={`no-print sticky top-0 hidden h-screen w-64 shrink-0 md:flex ${asideClass}`}>
        {brand}
        {nav}
        <div className="mt-auto pt-4">{footer}</div>
      </aside>

      {/* Phone: top bar and slide-out menu */}
      <div className="no-print fixed inset-x-0 top-0 z-30 flex items-center justify-between bg-gradient-to-r from-slate-900 to-teal-900 px-4 py-3 text-white shadow-lg md:hidden">
        <span className="flex items-center gap-2 font-extrabold">
          <Pill className="h-5 w-5" /> Smart Pharmacy
        </span>
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="rounded-lg p-1.5 transition hover:bg-white/20"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>
      {open && (
        <div className="no-print fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <aside className={`absolute inset-y-0 left-0 w-72 shadow-2xl ${asideClass}`}>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
            {brand}
            {nav}
            <div className="mt-auto pt-4">{footer}</div>
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-10 pt-20 sm:px-6 md:p-8">{children}</main>
    </div>
  );
}
