import Link from "next/link";
import { notFound } from "next/navigation";
import { Undo2 } from "lucide-react";
import { hasRole, requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime, day, money } from "@/lib/format";
import { CAN } from "@/lib/types";
import { Card, Notice, PageHeader, inputClass, labelClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { SubmitButton } from "@/components/submit-button";
import { returnItems } from "./actions";

type Line = {
  id: number;
  quantity: number;
  unit_price: number;
  batches: { batch_no: string; expiry_date: string; medicines: { name: string; strength: string | null } };
};
type Return = {
  id: number;
  reason: string | null;
  refund: number;
  returned_at: string;
  sale_return_items: { sale_item_id: number; quantity: number }[];
};

export default async function InvoicePage({ params, searchParams }: PageProps<"/sales/[id]">) {
  const profile = await requireProfile();
  const { id } = await params;
  const { msg, error } = await searchParams;
  const saleId = Number(id);
  if (!Number.isInteger(saleId)) notFound();
  const supabase = await createClient();

  const [{ data: sale }, { data: items }, { data: rx }, returnsResult] = await Promise.all([
    supabase.from("sale_totals").select("*").eq("sale_id", saleId).maybeSingle(),
    supabase
      .from("sale_items")
      .select("id, quantity, unit_price, batches(batch_no, expiry_date, medicines(name, strength))")
      .eq("sale_id", saleId)
      .order("id"),
    supabase.from("prescriptions").select("doctor_name, notes").eq("sale_id", saleId).maybeSingle(),
    // Returns exist once migration 0005 is installed; before that this is just empty.
    supabase
      .from("sale_returns")
      .select("id, reason, refund, returned_at, sale_return_items(sale_item_id, quantity)")
      .eq("sale_id", saleId)
      .order("returned_at"),
  ]);
  if (!sale) notFound();

  const lines = (items ?? []) as unknown as Line[];
  const returns = (returnsResult.data ?? []) as unknown as Return[];
  const returned = new Map<number, number>();
  for (const r of returns) for (const it of r.sale_return_items) returned.set(it.sale_item_id, (returned.get(it.sale_item_id) ?? 0) + it.quantity);
  const refunded = returns.reduce((sum, r) => sum + Number(r.refund), 0);
  const canReturn = hasRole(profile, CAN.returns) && lines.some((l) => l.quantity > (returned.get(l.id) ?? 0));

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
      <Notice msg={msg} error={error} />
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-lg shadow-violet-200/60 ring-1 ring-violet-100 print:shadow-none print:ring-0">
        <div className="mb-6 flex justify-between gap-4">
          <div>
            <p className="bg-gradient-to-r from-violet-700 to-fuchsia-600 bg-clip-text text-xl font-extrabold text-transparent print:text-black">
              Smart Pharmacy
            </p>
            <p className="text-sm text-slate-600">Sales invoice</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">{sale.invoice_no}</p>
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
            {lines.map((i) => {
              const b = i.batches;
              const back = returned.get(i.id) ?? 0;
              return (
                <tr key={i.id} className="border-b border-slate-100">
                  <td className="py-2">
                    {b.medicines.name} {b.medicines.strength}
                    {back > 0 && <span className="ml-2 text-xs font-semibold text-rose-600">({back} returned)</span>}
                  </td>
                  <td className="py-2">{b.batch_no} · {day(b.expiry_date)}</td>
                  <td className="py-2 text-right">{i.quantity}</td>
                  <td className="py-2 text-right">{money(i.unit_price)}</td>
                  <td className="py-2 text-right">{money(i.quantity * Number(i.unit_price))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="ml-auto mt-4 w-64 space-y-1 text-sm">
          <p className="flex justify-between"><span>Subtotal</span><span>{money(sale.subtotal)}</span></p>
          <p className="flex justify-between"><span>Discount</span><span>− {money(sale.discount)}</span></p>
          <p className="flex justify-between border-t border-slate-300 pt-1 text-base font-bold"><span>Total</span><span>{money(sale.total)}</span></p>
          {refunded > 0 && (
            <>
              <p className="flex justify-between text-rose-600"><span>Refunded</span><span>− {money(refunded)}</span></p>
              <p className="flex justify-between font-semibold"><span>Net paid</span><span>{money(Number(sale.total) - refunded)}</span></p>
            </>
          )}
        </div>
        {rx && (
          <p className="mt-6 text-sm text-slate-600">
            Prescription: {rx.doctor_name}{rx.notes ? ` · ${rx.notes}` : ""}
          </p>
        )}
        <p className="mt-8 text-center text-xs text-slate-500">Thank you. Please check the expiry date before use.</p>
      </div>

      {returns.length > 0 && (
        <Card title="Returns on this bill" className="no-print mx-auto mt-6 max-w-2xl">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>When</th>
                <th className={thClass}>Items</th>
                <th className={thClass}>Reason</th>
                <th className={`${thClass} text-right`}>Refund</th>
              </tr>
            </thead>
            <tbody>
              {returns.map((r) => (
                <tr key={r.id}>
                  <td className={tdClass}>{dateTime(r.returned_at)}</td>
                  <td className={tdClass}>{r.sale_return_items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td className={tdClass}>{r.reason ?? "—"}</td>
                  <td className={`${tdClass} text-right font-semibold`}>{money(r.refund)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {canReturn && (
        <Card
          className="no-print mx-auto mt-6 max-w-2xl"
          title={<span className="flex items-center gap-2"><Undo2 className="h-4 w-4 text-fuchsia-600" /> Return items</span>}
        >
          <form action={returnItems} className="space-y-4">
            <input type="hidden" name="sale_id" value={saleId} />
            <p className="text-sm text-slate-600">
              Returned items go back into stock. The refund follows the bill&apos;s discount.
            </p>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Medicine</th>
                  <th className={thClass}>Can return</th>
                  <th className={`${thClass} w-32`}>Return qty</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((i) => {
                  const left = i.quantity - (returned.get(i.id) ?? 0);
                  return (
                    <tr key={i.id}>
                      <td className={tdClass}>{i.batches.medicines.name} {i.batches.medicines.strength}</td>
                      <td className={tdClass}>{left}</td>
                      <td className={tdClass}>
                        <input
                          type="number"
                          name={`qty_${i.id}`}
                          min={0}
                          max={left}
                          step={1}
                          defaultValue={0}
                          disabled={left === 0}
                          aria-label={`Return quantity for ${i.batches.medicines.name}`}
                          className={inputClass}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div>
              <label className={labelClass} htmlFor="reason">Reason (optional)</label>
              <input id="reason" name="reason" placeholder="e.g. wrong medicine, unopened pack" className={inputClass} />
            </div>
            <SubmitButton>Return and refund</SubmitButton>
          </form>
        </Card>
      )}
    </>
  );
}
