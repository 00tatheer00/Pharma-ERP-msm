"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass, dangerButtonClass, inputClass, labelClass, secondaryButtonClass } from "@/components/ui";
import { money } from "@/lib/format";
import { createPurchase, type PurchaseLine } from "../actions";

type Option = { id: number; name: string };

const emptyLine = (): PurchaseLine => ({
  medicine_id: 0,
  batch_no: "",
  mfg_date: "",
  expiry_date: "",
  quantity: 1,
  unit_cost: 0,
  sale_price: 0,
});

export function PurchaseForm({ suppliers, medicines }: { suppliers: Option[]; medicines: Option[] }) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(0);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [lines, setLines] = useState<PurchaseLine[]>([emptyLine()]);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const update = (i: number, patch: Partial<PurchaseLine>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((sum, l) => sum + l.quantity * l.unit_cost, 0);

  function submit() {
    setError("");
    startTransition(async () => {
      const result = await createPurchase({ supplierId, invoiceNo, lines });
      if (result.error) setError(result.error);
      else router.push(`/purchases?msg=${encodeURIComponent("Purchase saved and stock updated.")}`);
    });
  }

  return (
    <div className="space-y-6">
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className={labelClass}>Supplier</label>
          <select value={supplierId} onChange={(e) => setSupplierId(Number(e.target.value))} className={inputClass}>
            <option value={0}>Choose…</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Supplier invoice no.</label>
          <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} className={inputClass} />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-600">
              <th className="p-1">Medicine</th>
              <th className="p-1">Batch no.</th>
              <th className="p-1">Mfg</th>
              <th className="p-1">Expiry</th>
              <th className="p-1">Qty</th>
              <th className="p-1">Cost (Rs.)</th>
              <th className="p-1">Sale price (Rs.)</th>
              <th className="p-1"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="p-1">
                  <select value={l.medicine_id} onChange={(e) => update(i, { medicine_id: Number(e.target.value) })} className={inputClass}>
                    <option value={0}>Choose…</option>
                    {medicines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </td>
                <td className="p-1"><input value={l.batch_no} onChange={(e) => update(i, { batch_no: e.target.value })} className={inputClass} /></td>
                <td className="p-1"><input type="date" value={l.mfg_date} onChange={(e) => update(i, { mfg_date: e.target.value })} className={inputClass} /></td>
                <td className="p-1"><input type="date" value={l.expiry_date} onChange={(e) => update(i, { expiry_date: e.target.value })} className={inputClass} /></td>
                <td className="p-1 w-24"><input type="number" min={1} value={l.quantity} onChange={(e) => update(i, { quantity: Number(e.target.value) || 0 })} className={inputClass} /></td>
                <td className="p-1 w-28"><input type="number" min={0} step="0.01" value={l.unit_cost} onChange={(e) => update(i, { unit_cost: Number(e.target.value) || 0 })} className={inputClass} /></td>
                <td className="p-1 w-28"><input type="number" min={0} step="0.01" value={l.sale_price} onChange={(e) => update(i, { sale_price: Number(e.target.value) || 0 })} className={inputClass} /></td>
                <td className="p-1">
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className={dangerButtonClass}>✕</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={() => setLines((ls) => [...ls, emptyLine()])} className={secondaryButtonClass}>
          Add row
        </button>
        <div className="flex items-center gap-4">
          <p className="text-sm">Total cost: <span className="font-semibold">{money(total)}</span></p>
          <button type="button" disabled={pending} onClick={submit} className={buttonClass}>
            {pending ? "Saving…" : "Save purchase"}
          </button>
        </div>
      </div>
    </div>
  );
}
