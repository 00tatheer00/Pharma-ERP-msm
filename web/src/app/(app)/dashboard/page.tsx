import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { money, day } from "@/lib/format";
import { EXPIRY_LABELS, type ExpiryStatus } from "@/lib/types";
import { Badge, Card, Empty, Notice, PageHeader, Stat, expiryColor, tableClass, tdClass, thClass } from "@/components/ui";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const profile = await requireProfile();
  const { msg, error } = await searchParams;
  const supabase = await createClient();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [medicines, lowStock, expiring, expired, todaySales, soon] = await Promise.all([
    supabase.from("medicines").select("id", { count: "exact", head: true }),
    supabase.from("medicine_stock").select("medicine_id", { count: "exact", head: true }).eq("low_stock", true),
    supabase.from("batch_expiry").select("batch_id", { count: "exact", head: true }).eq("expiry_status", "within_30_days"),
    supabase.from("batch_expiry").select("batch_id", { count: "exact", head: true }).eq("expiry_status", "expired"),
    supabase.from("sale_totals").select("total").gte("sold_at", startOfDay.toISOString()),
    supabase
      .from("batch_expiry")
      .select("batch_id, medicine_name, strength, batch_no, expiry_date, quantity, days_left, expiry_status")
      .neq("expiry_status", "ok")
      .order("expiry_date")
      .limit(8),
  ]);

  const salesTotal = (todaySales.data ?? []).reduce((sum, s) => sum + Number(s.total), 0);

  return (
    <>
      <PageHeader title={`Welcome, ${profile.full_name || "staff"}`} subtitle="Today at a glance" />
      <Notice msg={msg} error={error} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Medicines" value={medicines.count ?? 0} />
        <Stat label="Low stock" value={lowStock.count ?? 0} tone={lowStock.count ? "orange" : "gray"} />
        <Stat label="Expiring in 30 days" value={expiring.count ?? 0} tone={expiring.count ? "orange" : "gray"} />
        <Stat label="Expired in stock" value={expired.count ?? 0} tone={expired.count ? "red" : "gray"} />
        <Stat label="Sales today" value={money(salesTotal)} tone="green" />
      </div>

      <Card title="Expiry alerts">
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
                  <td className={tdClass}>{b.medicine_name} {b.strength}</td>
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
        <Link href="/expiry" className="mt-4 inline-block text-sm text-blue-600 hover:underline">
          See all expiry alerts
        </Link>
      </Card>
    </>
  );
}
