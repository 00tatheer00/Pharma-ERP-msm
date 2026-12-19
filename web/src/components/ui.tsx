import type { ReactNode } from "react";

// Shared look: vibrant violet/fuchsia brand, white cards on a tinted background,
// smooth hover lifts. Change colours here and every page follows.

export const inputClass =
  "w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition duration-150 placeholder:text-slate-400 hover:border-violet-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15";
export const labelClass = "mb-1 block text-sm font-semibold text-slate-700";
export const buttonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-500/25 transition duration-150 hover:-translate-y-0.5 hover:from-violet-500 hover:to-fuchsia-500 hover:shadow-lg hover:shadow-fuchsia-500/35 active:translate-y-0 disabled:pointer-events-none disabled:from-violet-300 disabled:to-fuchsia-300 disabled:shadow-none";
export const secondaryButtonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-700 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-violet-400 hover:bg-violet-50 hover:shadow-md active:translate-y-0";
export const dangerButtonClass =
  "inline-flex cursor-pointer items-center justify-center rounded-lg px-2 py-1 text-sm font-semibold text-rose-600 transition duration-150 hover:bg-rose-50 hover:text-rose-700";
export const linkClass = "font-semibold text-violet-700 transition hover:text-fuchsia-600 hover:underline";
export const tableClass = "w-full text-left text-sm [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-violet-50/70";
export const thClass =
  "border-b border-violet-100 bg-violet-50/80 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-violet-900 first:rounded-tl-xl last:rounded-tr-xl";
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
        <h1 className="bg-gradient-to-r from-violet-700 via-fuchsia-600 to-pink-500 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl">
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
      className={`overflow-x-auto rounded-2xl border border-white bg-white/90 p-5 shadow-sm shadow-violet-200/50 ring-1 ring-violet-100 backdrop-blur transition duration-200 hover:shadow-lg hover:shadow-violet-200/60 ${className}`}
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

const STAT_TONES = {
  gray: "from-violet-600 to-indigo-600 shadow-violet-500/30",
  blue: "from-sky-500 to-blue-600 shadow-sky-500/30",
  red: "from-rose-500 to-red-600 shadow-rose-500/30",
  orange: "from-amber-400 to-orange-500 shadow-orange-500/30",
  green: "from-emerald-500 to-teal-600 shadow-emerald-500/30",
  pink: "from-fuchsia-500 to-pink-600 shadow-fuchsia-500/30",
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
    <div
      className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-lg transition duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:shadow-xl ${STAT_TONES[tone]}`}
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15 transition duration-300 group-hover:scale-125" />
      <div className="relative flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-white/90">{label}</p>
        {icon && <span className="rounded-lg bg-white/20 p-1.5 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
      </div>
      <p className="relative mt-2 text-2xl font-extrabold tracking-tight">{value}</p>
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
      ? "border-transparent bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-fuchsia-500/30"
      : "border-violet-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-violet-400 hover:bg-violet-50 hover:text-violet-700"
  }`;
}
