import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export const labelClass = "mb-1 block text-sm font-medium text-slate-700";
export const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60";
export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50";
export const dangerButtonClass =
  "inline-flex items-center justify-center rounded-md px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50";
export const tableClass = "w-full text-left text-sm";
export const thClass = "border-b border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-600";
export const tdClass = "border-b border-slate-100 px-3 py-2";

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
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {title && <h2 className="mb-4 text-base font-semibold">{title}</h2>}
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
      className={`no-print mb-4 rounded-md border px-4 py-3 text-sm ${
        e ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"
      }`}
    >
      {e ?? m}
    </div>
  );
}

const BADGE_COLORS = {
  red: "bg-red-100 text-red-800",
  orange: "bg-orange-100 text-orange-800",
  yellow: "bg-yellow-100 text-yellow-800",
  green: "bg-green-100 text-green-800",
  blue: "bg-blue-100 text-blue-800",
  gray: "bg-slate-100 text-slate-700",
};

export function Badge({ color = "gray", children }: { color?: keyof typeof BADGE_COLORS; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_COLORS[color]}`}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Stat({ label, value, tone = "gray" }: { label: string; value: ReactNode; tone?: "gray" | "red" | "orange" | "green" }) {
  const tones = {
    gray: "text-slate-900",
    red: "text-red-600",
    orange: "text-orange-600",
    green: "text-green-700",
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-600">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tones[tone]}`}>{value}</p>
    </div>
  );
}

export function expiryColor(status: string): keyof typeof BADGE_COLORS {
  if (status === "expired") return "red";
  if (status === "within_30_days") return "orange";
  if (status === "within_60_days" || status === "within_90_days") return "yellow";
  return "green";
}
