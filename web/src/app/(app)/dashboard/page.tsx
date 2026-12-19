import Link from "next/link";
import { AlertTriangle, ShieldCheck, Trash2, Boxes, CalendarClock, PackagePlus, Pill, Receipt, ScanLine, ShoppingCart, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { hasRole, requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { money, day, pkDayStart, pkToday } from "@/lib/format";
import { CAN, EXPIRY_LABELS, type ExpiryStatus } from "@/lib/types";
import { Badge, Card, Empty, Notice, PageHeader, Stat, buttonClass, expiryColor, linkClass, tableClass, tdClass, thClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { loadDemoData, removeDemoData } from "./demo-data";
import { becomeFirstAdmin, countAdmins } from "./first-admin";
import { ConfirmButton } from "@/components/submit-button";

// Loading demo data makes about 60 database calls; give it room on slow links.
export const maxDuration = 60;

function addDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const pkDate = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(ts));

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const profile = await requireProfile();
  const { msg, error } = await searchParams;
  const supabase = await createClient();

  const today = pkToday();
  const weekStart = addDays(today, -6);

  const isAdmin = hasRole(profile, CAN.admin);
  const [medicines, lowStock, expiring, expired, weekSales, soon, lowList, topItems, demo] = await Promise.all([
    supabase.from("medicines").select("id", { count: "exact", head: true }),
    supabase.from("medicine_stock").select("medicine_id", { count: "exact", head: true }).eq("low_stock", true),
    supabase.from("batch_expiry").select("batch_id", { count: "exact", head: true }).eq("expiry_status", "within_30_days"),
    supabase.from("batch_expiry").select("batch_id", { count: "exact", head: true }).eq("expiry_status", "expired"),
    // "*" so this works before and after migration 0005 (which adds "net": total minus refunds).
    supabase.from("sale_totals").select("*").gte("sold_at", pkDayStart(weekStart)),
    supabase
      .from("batch_expiry")
      .select("batch_id, medicine_id, medicine_name, strength, batch_no, expiry_date, quantity, days_left, expiry_status")
      .neq("expiry_status", "ok")
      .order("expiry_date")
      .limit(6),
    supabase
      .from("medicine_stock")
      .select("medicine_id, name, strength, usable_quantity, reorder_level")
      .eq("low_stock", true)
      .order("usable_quantity")
      .limit(6),
    supabase
      .from("sale_items")
      .select("quantity, unit_price, sales!inner(sold_at), batches(medicines(name, strength))")
      .gte("sales.sold_at", pkDayStart(weekStart)),
    isAdmin
      ? supabase.from("batches").select("id", { count: "exact", head: true }).like("batch_no", "DM-%")
      : Promise.resolve({ count: 0 }),
  ]);

  // Sales per day for the last 7 days (Pakistan dates).
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const byDay = new Map(days.map((d) => [d, { total: 0, bills: 0 }]));
  for (const s of weekSales.data ?? []) {
    const d = byDay.get(pkDate(s.sold_at));
    if (d) {
      d.total += Number(s.net ?? s.total);
      d.bills += 1;
    }
  }
  const todayRow = byDay.get(today)!;
  const weekTotal = [...byDay.values()].reduce((sum, d) => sum + d.total, 0);
  const max = Math.max(...[...byDay.values()].map((d) => d.total), 1);

  // Best sellers this week by revenue.
  const top = new Map<string, { qty: number; revenue: number }>();
  for (const it of topItems.data ?? []) {
    const med = (it.batches as unknown as { medicines: { name: string; strength: string | null } | null } | null)?.medicines;
    const name = med ? `${med.name} ${med.strength ?? ""}`.trim() : "Unknown";
    const t = top.get(name) ?? { qty: 0, revenue: 0 };
    t.qty += it.quantity;
    t.revenue += it.quantity * Number(it.unit_price);
    top.set(name, t);
  }
  const topList = [...top.entries()].sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 5);
  const topMax = Math.max(...topList.map(([, t]) => t.revenue), 1);

  const actions = [
    { href: "/pos", label: "New sale", icon: ShoppingCart, tone: "from-blue-500 to-blue-600", show: hasRole(profile, CAN.sell) },
    { href: "/medicines/new", label: "Add medicine", icon: Pill, tone: "from-sky-500 to-blue-600", show: hasRole(profile, CAN.editInventory) },
    { href: "/purchases/new", label: "Record purchase", icon: PackagePlus, tone: "from-emerald-500 to-emerald-700", show: hasRole(profile, CAN.editInventory) },
    { href: "/scan", label: "Shelf scan", icon: ScanLine, tone: "from-amber-400 to-orange-500", show: hasRole(profile, CAN.scan) },
    { href: "/sales", label: "Sales history", icon: Receipt, tone: "from-indigo-500 to-indigo-600", show: true },
  ].filter((a) => a.show);

  const hasDemo = (demo.count ?? 0) > 0;
  // Non-admins: is there an admin at all? (null = cannot tell, no service key)
  const admins = isAdmin ? 1 : await countAdmins();

  return (
    <>
      <PageHeader title={`Welcome, ${profile.full_name || "staff"} 👋`} subtitle={`Today at a glance · ${day(today)}`} />
      <Notice msg={msg} error={error} />

      {!isAdmin && admins === 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-50 p-5 ring-1 ring-blue-200">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-blue-600" />
            <div>
              <p className="font-bold text-slate-800">This system has no admin yet</p>
              <p className="text-sm text-slate-600">
                New accounts start as Cashier. Make this account the admin to load demo data, add medicines and manage staff.
              </p>
            </div>
          </div>
          <form action={becomeFirstAdmin}>
            <SubmitButton className={buttonClass}>
              <ShieldCheck className="h-4 w-4" /> Make me admin
            </SubmitButton>
          </form>
        </div>
      )}

      {!isAdmin && admins !== 0 && (
        <p className="mb-6 rounded-2xl bg-white/80 px-5 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
          You are signed in as <b>{profile.role.replace("_", " ")}</b>. Demo data and staff settings are for admins:{" "}
          {admins === null
            ? "in Supabase, open SQL Editor and run: update profiles set role = 'admin' where id = (select id from auth.users where email = 'your email');"
            : "ask an admin to change your role in Users and roles."}
        </p>
      )}

      {isAdmin && hasDemo && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/80 px-5 py-3 text-sm ring-1 ring-amber-200">
          <p className="flex items-center gap-2 text-slate-700">
            <Sparkles className="h-4 w-4 text-amber-500" /> Demo data is loaded. Remove it before using the system for real.
          </p>
          <form action={removeDemoData}>
            <ConfirmButton
              message="Remove all demo medicines, batches, purchases and sales? Real records are not touched."
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-4 w-4" /> Remove demo data
            </ConfirmButton>
          </form>
        </div>
      )}

      {isAdmin && !hasDemo && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-50 p-5 ring-1 ring-blue-200">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-blue-600" />
            <div>
              <p className="font-bold text-slate-800">Try the system with sample data</p>
              <p className="text-sm text-slate-600">
                Adds 29 medicines, 9 categories, 5 suppliers, purchases with expiry alerts and low stock, and a week of sales. You can remove it all later with one click.
              </p>
            </div>
          </div>
          <form action={loadDemoData}>
            <SubmitButton className={buttonClass}>
              <Sparkles className="h-4 w-4" /> Load demo data
            </SubmitButton>
          </form>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Sales today" value={money(todayRow.total)} tone="green" icon={<Wallet />} />
        <Stat label="Medicines" value={medicines.count ?? 0} tone="gray" icon={<Pill />} />
        <Stat label="Low stock" value={lowStock.count ?? 0} tone="blue" icon={<Boxes />} />
        <Stat label="Expiring in 30 days" value={expiring.count ?? 0} tone="orange" icon={<CalendarClock />} />
        <Stat label="Expired in stock" value={expired.count ?? 0} tone="red" icon={<AlertTriangle />} />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {actions.map(({ href, label, icon: Icon, tone }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-3 rounded-2xl bg-white/90 p-3 shadow-sm ring-1 ring-blue-100 transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-blue-200/70 hover:ring-blue-300"
          >
            <span className={`rounded-xl bg-gradient-to-br p-2.5 text-white shadow-md transition duration-200 group-hover:rotate-6 group-hover:scale-110 ${tone}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-slate-700 group-hover:text-blue-700">{label}</span>
          </Link>
        ))}
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-5">
        <Card
          className="lg:col-span-3"
          title={
            <span className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue-600" /> Sales, last 7 days</span>
              <span className="text-sm font-semibold text-slate-500">Total {money(weekTotal)}</span>
            </span>
          }
        >
          <div className="relative flex h-52 items-end gap-2 border-b border-slate-200 pt-6 sm:gap-4" aria-hidden>
            {days.map((d) => {
              const v = byDay.get(d)!;
              const h = v.total > 0 ? Math.max((v.total / max) * 100, 3) : 0;
              return (
                <div key={d} className="group relative flex h-full flex-1 cursor-default flex-col justify-end rounded-t-lg transition hover:bg-blue-50/70">
                  <div className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition group-hover:opacity-100" style={{ bottom: `calc(${h}% + 8px)` }}>
                    <p className="font-semibold">{money(v.total)}</p>
                    <p className="text-white/70">{v.bills} bill{v.bills === 1 ? "" : "s"} · {day(d)}</p>
                  </div>
                  <div
                    className={`mx-auto w-full max-w-12 rounded-t transition duration-200 group-hover:brightness-110 ${
                      d === today ? "bg-blue-800" : "bg-blue-500 group-hover:bg-blue-600"
                    }`}
                    style={{ height: `${h}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2 sm:gap-4" aria-hidden>
            {days.map((d) => (
              <p key={d} className={`flex-1 text-center text-xs ${d === today ? "font-bold text-blue-800" : "text-slate-500"}`}>
                {d === today ? "Today" : new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
              </p>
            ))}
          </div>
          {/* Wrapped: a table ignores the 1px size of sr-only and made the card scroll. */}
          <div className="sr-only">
          <table>
            <caption>Sales per day, last 7 days</caption>
            <thead><tr><th>Date</th><th>Bills</th><th>Total</th></tr></thead>
            <tbody>
              {days.map((d) => (
                <tr key={d}><td>{day(d)}</td><td>{byDay.get(d)!.bills}</td><td>{money(byDay.get(d)!.total)}</td></tr>
              ))}
            </tbody>
          </table>
          </div>
        </Card>

        <Card className="lg:col-span-2" title="Best sellers this week">
          {topList.length > 0 ? (
            <ul className="space-y-3">
              {topList.map(([name, t]) => (
                <li key={name} className="group rounded-lg p-1 transition hover:bg-blue-50">
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-slate-700 group-hover:text-blue-700">{name}</span>
                    <span className="shrink-0 font-semibold text-slate-800">{money(t.revenue)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-blue-100">
                    <div className="h-2 rounded-full bg-blue-500 transition-all group-hover:bg-blue-600" style={{ width: `${(t.revenue / topMax) * 100}%` }} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{t.qty} units sold</p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No sales in the last 7 days.</Empty>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Expiry alerts">
          {soon.data && soon.data.length > 0 ? (
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Medicine</th>
                  <th className={thClass}>Batch</th>
                  <th className={thClass}>Expiry</th>
                  <th className={thClass}>Qty</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {soon.data.map((b) => (
                  <tr key={b.batch_id}>
                    <td className={tdClass}>
                      <Link href={`/medicines/${b.medicine_id}`} className={linkClass}>{b.medicine_name} {b.strength}</Link>
                    </td>
                    <td className={tdClass}>{b.batch_no}</td>
                    <td className={tdClass}>{day(b.expiry_date)}</td>
                    <td className={tdClass}>{b.quantity}</td>
                    <td className={tdClass}>
                      <Badge color={expiryColor(b.expiry_status)}>{EXPIRY_LABELS[b.expiry_status as ExpiryStatus]}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>No medicines are expired or expiring in the next 90 days.</Empty>
          )}
          <Link href="/expiry" className={`mt-4 inline-block text-sm ${linkClass}`}>See all expiry alerts →</Link>
        </Card>

        <Card className="lg:col-span-2" title="Low stock">
          {lowList.data && lowList.data.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {lowList.data.map((m) => (
                <li key={m.medicine_id}>
                  <Link
                    href={`/medicines/${m.medicine_id}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-sm transition hover:bg-blue-50"
                  >
                    <span className="font-medium text-slate-700">{m.name} {m.strength}</span>
                    <span className="flex items-center gap-2">
                      <Badge color={m.usable_quantity === 0 ? "red" : "orange"}>{m.usable_quantity} left</Badge>
                      <span className="text-xs text-slate-500">min {m.reorder_level}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Every medicine is above its reorder level.</Empty>
          )}
          <Link href="/medicines?low=1" className={`mt-4 inline-block text-sm ${linkClass}`}>See all low stock →</Link>
        </Card>
      </div>
    </>
  );
}
