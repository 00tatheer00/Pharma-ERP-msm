import type { ReactNode } from "react";

// Shared look: blue brand with a navy sidebar and plain white cards.
// Change colours here and every page follows.

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition duration-150 placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";
export const labelClass = "mb-1 block text-sm font-semibold text-slate-700";
export const buttonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition duration-150 hover:bg-blue-700 disabled:pointer-events-none disabled:bg-blue-300";
export const secondaryButtonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition duration-150 hover:bg-slate-50";
export const dangerButtonClass =
  "inline-flex cursor-pointer items-center justify-center rounded-lg px-2 py-1 text-sm font-semibold text-rose-600 transition duration-150 hover:bg-rose-50 hover:text-rose-700";
export const linkClass = "font-semibold text-blue-700 transition hover:text-blue-900 hover:underline";
export const tableClass = "w-full text-left text-sm [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-slate-50";
export const thClass =
  "border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600";
export const tdClass = "border-b border-slate-100 px-3 py-2.5";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section
      className={`overflow-x-auto rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
    >
      {title && <h2 className="mb-4 text-base font-bold text-slate-800">{title}</h2>}
      {children}
    </section>
  );
}

export function Notice({ msg, error }: { msg?: string | string[]; error?: string | string[] }) {
  const m = Array.isArray(msg) ? msg[0] : msg;
  const e = Array.isArray(error) ? error[0] : error;
  if (!m && !e) return null;
  return (
    <div
      role={e ? "alert" : "status"}
      className={`no-print mb-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${
        e ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      <span aria-hidden>{e ? "⚠️" : "✅"}</span>
      {e ?? m}
    </div>
  );
}

const BADGE_COLORS = {
  red: "bg-rose-100 text-rose-700 ring-rose-200",
  orange: "bg-orange-100 text-orange-700 ring-orange-200",
  yellow: "bg-amber-100 text-amber-800 ring-amber-200",
  green: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  blue: "bg-sky-100 text-sky-700 ring-sky-200",
  gray: "bg-slate-100 text-slate-700 ring-slate-200",
};

export function Badge({ color = "gray", children }: { color?: keyof typeof BADGE_COLORS; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${BADGE_COLORS[color]}`}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-sm text-slate-500">{children}</p>;
}

// Icon colour per stat card; the card itself stays white.
const STAT_TONES = {
  gray: "bg-slate-100 text-slate-700",
  blue: "bg-blue-50 text-blue-700",
  red: "bg-red-50 text-red-700",
  orange: "bg-amber-50 text-amber-700",
  green: "bg-emerald-50 text-emerald-700",
  indigo: "bg-indigo-50 text-indigo-700",
};

export function Stat({
  label,
  value,
  tone = "gray",
  icon,
}: {
  label: string;
  value: ReactNode;
  tone?: keyof typeof STAT_TONES;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {icon && <span className={`rounded-lg p-1.5 [&_svg]:h-4 [&_svg]:w-4 ${STAT_TONES[tone]}`}>{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
    </div>
  );
}

export function expiryColor(status: string): keyof typeof BADGE_COLORS {
  if (status === "expired") return "red";
  if (status === "within_30_days") return "orange";
  if (status === "within_60_days" || status === "within_90_days") return "yellow";
  return "green";
}

/** Pill links used as filters/tabs (expiry, reports). */
export function pillClass(active: boolean) {
  return `rounded-full border px-3.5 py-1.5 text-sm font-semibold transition duration-150 ${
    active
      ? "border-blue-600 bg-blue-600 text-white"
      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
  }`;
}
