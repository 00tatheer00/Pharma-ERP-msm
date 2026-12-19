"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass, dangerButtonClass, inputClass, labelClass } from "@/components/ui";
import { day, money } from "@/lib/format";
import { createSale } from "./actions";

export type SellableBatch = {
  batch_id: number;
  medicine: string;
  generic: string | null;
  barcode: string | null;
  batch_no: string;
  expiry_date: string;
  quantity: number;
  sale_price: number;
};

type Line = { batch: SellableBatch; quantity: number };

export function Pos({ batches }: { batches: SellableBatch[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [notes, setNotes] = useState("");
  const [discount, setDiscount] = useState(0);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return batches
      .filter((b) => b.medicine.toLowerCase().includes(q) || b.generic?.toLowerCase().includes(q) || b.barcode === q)
      .slice(0, 12);
  }, [search, batches]);

  const subtotal = lines.reduce((sum, l) => sum + l.quantity * l.batch.sale_price, 0);
  const total = Math.max(subtotal - discount, 0);

  function add(batch: SellableBatch) {
    setLines((ls) => {
      const existing = ls.find((l) => l.batch.batch_id === batch.batch_id);
      if (existing) {
        return ls.map((l) =>
          l.batch.batch_id === batch.batch_id ? { ...l, quantity: Math.min(l.quantity + 1, batch.quantity) } : l,
        );
      }
      return [...ls, { batch, quantity: 1 }];
    });
    setSearch("");
  }

  function setQty(batchId: number, quantity: number) {
    setLines((ls) => ls.map((l) => (l.batch.batch_id === batchId ? { ...l, quantity: Math.min(quantity, l.batch.quantity) } : l)));
  }

  function checkout() {
    setError("");
    const over = lines.find((l) => l.quantity > l.batch.quantity);
    if (over) {
      setError(`Only ${over.batch.quantity} left of ${over.batch.medicine} (batch ${over.batch.batch_no}).`);
      return;
    }
    if (discount > subtotal) {
      setError("Discount cannot be more than the bill.");
      return;
    }
    startTransition(async () => {
      const result = await createSale({
        items: lines.map((l) => ({ batch_id: l.batch.batch_id, quantity: l.quantity })),
        customerName,
        customerPhone,
        discount,
        doctorName,
        notes,
      });
      if (result.error) setError(result.error);
      else router.push(`/sales/${result.saleId}?msg=${encodeURIComponent("Sale completed.")}`);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="relative">
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) add(results[0]);
            }}
            placeholder="Search medicine or scan barcode, then press Enter"
            className={inputClass}
          />
          {results.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-80 w-full overflow-y-auto rounded-md border border-slate-200 bg-white shadow-lg">
              {results.map((b) => (
                <li key={b.batch_id}>
                  <button
                    type="button"
                    onClick={() => add(b)}
                    className="flex w-full justify-between px-3 py-2 text-left text-sm transition hover:bg-violet-50 hover:text-violet-700"
                  >
                    <span>
                      <span className="font-medium">{b.medicine}</span>
                      <span className="text-slate-500"> · batch {b.batch_no} · exp {day(b.expiry_date)}</span>
                    </span>
                    <span className="text-slate-600">{money(b.sale_price)} · {b.quantity} left</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="text-xs text-slate-500">
          The batch that expires first is listed first. Expired batches are never shown here.
        </p>

        <div className="overflow-x-auto rounded-2xl bg-white/90 p-3 shadow-sm ring-1 ring-violet-100">
        <table className="w-full text-sm [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-violet-50/70">
          <thead>
            <tr className="bg-violet-50/80 text-left text-xs font-bold uppercase tracking-wide text-violet-900">
              <th className="px-2 py-2.5">Medicine</th>
              <th className="px-2 py-2.5">Batch</th>
              <th className="px-2 py-2.5">Price</th>
              <th className="w-24 px-2 py-2.5">Qty</th>
              <th className="px-2 py-2.5 text-right">Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">The bill is empty.</td></tr>
            )}
            {lines.map((l) => (
              <tr key={l.batch.batch_id} className="border-b border-slate-100">
                <td className="px-2 py-2">{l.batch.medicine}</td>
                <td className="px-2 py-2">{l.batch.batch_no}</td>
                <td className="px-2 py-2">{money(l.batch.sale_price)}</td>
                <td className="px-2 py-2">
                  <input
                    type="number"
                    min={1}
                    max={l.batch.quantity}
                    value={l.quantity}
                    onChange={(e) => setQty(l.batch.batch_id, Math.max(1, Math.floor(Number(e.target.value)) || 1))}
                    className={inputClass}
                  />
                </td>
                <td className="px-2 py-2 text-right">{money(l.quantity * l.batch.sale_price)}</td>
                <td className="px-2 py-2 text-right">
                  <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x !== l))} className={dangerButtonClass}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Customer (optional)</h2>
        <div>
          <label className={labelClass}>Name</label>
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Phone</label>
          <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Doctor (prescription)</label>
          <input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Prescription notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Discount (Rs.)</label>
          <input type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
        </div>
        <div className="space-y-1 border-t border-slate-200 pt-4 text-sm">
          <p className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></p>
          <p className="flex justify-between"><span>Discount</span><span>− {money(discount)}</span></p>
          <p className="flex justify-between text-lg font-semibold"><span>Total</span><span>{money(total)}</span></p>
        </div>
        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{error}</p>}
        <button type="button" disabled={pending || lines.length === 0} onClick={checkout} className={`${buttonClass} w-full`}>
          {pending ? "Saving…" : "Complete sale"}
        </button>
      </div>
    </div>
  );
}
