import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateParam, dateTime, money, pkDayEnd, pkDayStart } from "@/lib/format";
import { Badge, Card, Empty, Notice, PageHeader, inputClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await requireProfile();
  const sp = await searchParams;
  const { msg, error } = sp;
  const from = dateParam(sp.from);
  const to = dateParam(sp.to);
  const supabase = await createClient();
  let query = supabase
    .from("sale_totals")
    .select("*") // includes "refunded" and "net" once migration 0005 is installed
    .order("sold_at", { ascending: false })
    .limit(200);
  if (from) query = query.gte("sold_at", pkDayStart(from));
  if (to) query = query.lte("sold_at", pkDayEnd(to));
  const { data: sales } = await query;
  const total = (sales ?? []).reduce((s, x) => s + Number(x.net ?? x.total), 0);

  return (
    <>
      <PageHeader title="Sales history" subtitle={`${sales?.length ?? 0} bills · ${money(total)}`} />
      <Notice msg={msg} error={error} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <label className="text-sm">From <input type="date" name="from" defaultValue={from ?? ""} className={inputClass} /></label>
        <label className="text-sm">To <input type="date" name="to" defaultValue={to ?? ""} className={inputClass} /></label>
        <button className={secondaryButtonClass}>Filter</button>
      </form>
      <Card>
        {sales && sales.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Invoice</th>
                <th className={thClass}>Date</th>
                <th className={thClass}>Customer</th>
                <th className={thClass}>Packs</th>
                <th className={thClass}>Discount</th>
                <th className={thClass}>Total</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.sale_id}>
                  <td className={tdClass}>
                    <Link href={`/sales/${s.sale_id}`} className="font-semibold text-violet-700 transition hover:text-fuchsia-600 hover:underline">{s.invoice_no}</Link>
                  </td>
                  <td className={tdClass}>{dateTime(s.sold_at)}</td>
                  <td className={tdClass}>{s.customer_name ?? "Walk-in"}</td>
                  <td className={tdClass}>{s.items}</td>
                  <td className={tdClass}>{money(s.discount)}</td>
                  <td className={tdClass}>
                    {money(s.total)}{" "}
                    {Number(s.refunded ?? 0) > 0 && <Badge color="red">− {money(s.refunded)} refunded</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No sales found.</Empty>
        )}
      </Card>
    </>
  );
}
