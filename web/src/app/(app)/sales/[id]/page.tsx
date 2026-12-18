import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime, day, money } from "@/lib/format";
import { Notice, PageHeader, secondaryButtonClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export default async function InvoicePage({ params, searchParams }: PageProps<"/sales/[id]">) {
  await requireProfile();
  const { id } = await params;
  const { msg } = await searchParams;
  const supabase = await createClient();

  const [{ data: sale }, { data: items }, { data: rx }] = await Promise.all([
    supabase.from("sale_totals").select("*").eq("sale_id", Number(id)).maybeSingle(),
    supabase
      .from("sale_items")
      .select("id, quantity, unit_price, batches(batch_no, expiry_date, medicines(name, strength))")
      .eq("sale_id", Number(id)),
    supabase.from("prescriptions").select("doctor_name, notes").eq("sale_id", Number(id)).maybeSingle(),
  ]);
  if (!sale) notFound();

  return (
    <>
      <PageHeader
        title={`Invoice ${sale.invoice_no}`}
        actions={
          <>
            <Link href="/pos" className={secondaryButtonClass}>New sale</Link>
            <PrintButton label="Print invoice" />
          </>
        }
      />
      <Notice msg={msg} />
      <div className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex justify-between">
          <div>
            <p className="text-xl font-semibold">Smart Pharmacy</p>
            <p className="text-sm text-slate-600">Sales invoice</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-medium">{sale.invoice_no}</p>
            <p>{dateTime(sale.sold_at)}</p>
            <p>Customer: {sale.customer_name ?? "Walk-in"}</p>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-300 text-left">
              <th className="py-2">Medicine</th>
              <th className="py-2">Batch / Exp</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Price</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map((i) => {
              const b = i.batches as unknown as { batch_no: string; expiry_date: string; medicines: { name: string; strength: string | null } };
              return (
                <tr key={i.id} className="border-b border-slate-100">
                  <td className="py-2">{b.medicines.name} {b.medicines.strength}</td>
                  <td className="py-2">{b.batch_no} · {day(b.expiry_date)}</td>
                  <td className="py-2 text-right">{i.quantity}</td>
                  <td className="py-2 text-right">{money(i.unit_price)}</td>
                  <td className="py-2 text-right">{money(i.quantity * Number(i.unit_price))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-4 ml-auto w-60 space-y-1 text-sm">
          <p className="flex justify-between"><span>Subtotal</span><span>{money(sale.subtotal)}</span></p>
          <p className="flex justify-between"><span>Discount</span><span>− {money(sale.discount)}</span></p>
          <p className="flex justify-between border-t border-slate-300 pt-1 text-base font-semibold"><span>Total</span><span>{money(sale.total)}</span></p>
        </div>
        {rx && (
          <p className="mt-6 text-sm text-slate-600">
            Prescription: {rx.doctor_name}{rx.notes ? ` · ${rx.notes}` : ""}
          </p>
        )}
        <p className="mt-8 text-center text-xs text-slate-500">Thank you. Please check the expiry date before use.</p>
      </div>
    </>
  );
}
