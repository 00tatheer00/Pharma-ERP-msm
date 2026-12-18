import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime, money } from "@/lib/format";
import { Card, Empty, Notice, PageHeader, inputClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await requireProfile();
  const { msg, error, from, to } = await searchParams;
  const supabase = await createClient();
  let query = supabase
    .from("sale_totals")
    .select("sale_id, invoice_no, sold_at, customer_name, items, discount, total")
    .order("sold_at", { ascending: false })
    .limit(200);
  if (typeof from === "string" && from) query = query.gte("sold_at", from);
  if (typeof to === "string" && to) query = query.lte("sold_at", to + "T23:59:59");
  const { data: sales } = await query;
  const total = (sales ?? []).reduce((s, x) => s + Number(x.total), 0);

  return (
    <>
      <PageHeader title="Sales history" subtitle={`${sales?.length ?? 0} bills · ${money(total)}`} />
      <Notice msg={msg} error={error} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <label className="text-sm">From <input type="date" name="from" defaultValue={typeof from === "string" ? from : ""} className={inputClass} /></label>
        <label className="text-sm">To <input type="date" name="to" defaultValue={typeof to === "string" ? to : ""} className={inputClass} /></label>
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
                <tr key={s.sale_id} className="hover:bg-slate-50">
                  <td className={tdClass}>
                    <Link href={`/sales/${s.sale_id}`} className="font-medium text-blue-700 hover:underline">{s.invoice_no}</Link>
                  </td>
                  <td className={tdClass}>{dateTime(s.sold_at)}</td>
                  <td className={tdClass}>{s.customer_name ?? "Walk-in"}</td>
                  <td className={tdClass}>{s.items}</td>
                  <td className={tdClass}>{money(s.discount)}</td>
                  <td className={tdClass}>{money(s.total)}</td>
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
