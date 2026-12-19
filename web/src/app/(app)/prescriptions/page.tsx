import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime } from "@/lib/format";
import { CAN } from "@/lib/types";
import { Card, Empty, PageHeader, tableClass, tdClass, thClass } from "@/components/ui";

export default async function PrescriptionsPage() {
  await requireRole(CAN.sell);
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("prescriptions")
    .select("id, doctor_name, notes, created_at, sale_id, customers(name, phone), sales(invoice_no)")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Recorded at the point of sale, with the doctor's name and notes" />
      <Card>
        {rows && rows.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Customer</th>
                <th className={thClass}>Doctor</th>
                <th className={thClass}>Notes</th>
                <th className={thClass}>Invoice</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const c = r.customers as unknown as { name: string; phone: string | null } | null;
                const s = r.sales as unknown as { invoice_no: string } | null;
                return (
                  <tr key={r.id}>
                    <td className={tdClass}>{dateTime(r.created_at)}</td>
                    <td className={tdClass}>{c ? `${c.name}${c.phone ? ` (${c.phone})` : ""}` : "Walk-in"}</td>
                    <td className={tdClass}>{r.doctor_name}</td>
                    <td className={tdClass}>{r.notes}</td>
                    <td className={tdClass}>
                      {s && r.sale_id && <Link href={`/sales/${r.sale_id}`} className="font-semibold text-violet-700 transition hover:text-fuchsia-600 hover:underline">{s.invoice_no}</Link>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>No prescriptions yet. Add the doctor&apos;s name on the POS screen to record one.</Empty>
        )}
      </Card>
    </>
  );
}
