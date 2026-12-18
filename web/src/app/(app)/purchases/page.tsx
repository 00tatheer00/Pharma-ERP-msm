import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime, money } from "@/lib/format";
import { CAN } from "@/lib/types";
import { Card, Empty, Notice, PageHeader, buttonClass, tableClass, tdClass, thClass } from "@/components/ui";

export default async function PurchasesPage({ searchParams }: PageProps<"/purchases">) {
  await requireRole(CAN.editInventory);
  const { msg, error } = await searchParams;
  const supabase = await createClient();
  const { data: purchases } = await supabase
    .from("purchases")
    .select("id, invoice_no, purchased_at, suppliers(name), purchase_items(quantity, unit_cost)")
    .order("purchased_at", { ascending: false })
    .limit(100);

  return (
    <>
      <PageHeader
        title="Purchases"
        subtitle="Stock received from suppliers"
        actions={<Link href="/purchases/new" className={buttonClass}>New purchase</Link>}
      />
      <Notice msg={msg} error={error} />
      <Card>
        {purchases && purchases.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Supplier</th>
                <th className={thClass}>Invoice</th>
                <th className={thClass}>Packs</th>
                <th className={thClass}>Total cost</th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((p) => {
                const items = (p.purchase_items ?? []) as { quantity: number; unit_cost: number }[];
                const supplier = p.suppliers as unknown as { name: string } | null;
                return (
                  <tr key={p.id}>
                    <td className={tdClass}>{dateTime(p.purchased_at)}</td>
                    <td className={tdClass}>{supplier?.name}</td>
                    <td className={tdClass}>{p.invoice_no}</td>
                    <td className={tdClass}>{items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td className={tdClass}>{money(items.reduce((s, i) => s + i.quantity * Number(i.unit_cost), 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>No purchases yet.</Empty>
        )}
      </Card>
    </>
  );
}
