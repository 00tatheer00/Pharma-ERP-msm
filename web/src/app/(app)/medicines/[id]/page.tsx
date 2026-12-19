import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { day, money } from "@/lib/format";
import { CAN, EXPIRY_LABELS, type ExpiryStatus } from "@/lib/types";
import {
  Badge, Card, Empty, Notice, PageHeader, dangerButtonClass, expiryColor, inputClass, labelClass,
  secondaryButtonClass, tableClass, tdClass, thClass,
} from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/submit-button";
import { MedicineForm } from "../medicine-form";
import { deleteBatch, deleteMedicine, saveBatch } from "../actions";

export default async function MedicinePage({ params, searchParams }: PageProps<"/medicines/[id]">) {
  const profile = await requireProfile();
  const canEdit = hasRole(profile, CAN.editInventory);
  const { id } = await params;
  const { msg, error, batch } = await searchParams;
  const supabase = await createClient();

  const [{ data: medicine }, { data: categories }, { data: suppliers }, { data: batches }] = await Promise.all([
    supabase.from("medicines").select("*").eq("id", Number(id)).maybeSingle(),
    supabase.from("categories").select("id, name").order("name"),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase
      .from("batches")
      .select("id, batch_no, mfg_date, expiry_date, quantity, purchase_price, sale_price, supplier_id, suppliers(name)")
      .eq("medicine_id", Number(id))
      .order("expiry_date"),
  ]);
  if (!medicine) notFound();

  const { data: expiry } = await supabase
    .from("batch_expiry")
    .select("batch_id, expiry_status, days_left")
    .eq("medicine_id", medicine.id);
  const statusById = new Map((expiry ?? []).map((e) => [e.batch_id, e]));
  const editing = batches?.find((b) => String(b.id) === batch);
  const total = (batches ?? []).reduce((sum, b) => sum + b.quantity, 0);

  return (
    <>
      <PageHeader
        title={`${medicine.name} ${medicine.strength ?? ""}`}
        subtitle={`${total} packs in ${batches?.length ?? 0} batches`}
        actions={<Link href="/medicines" className={secondaryButtonClass}>Back to list</Link>}
      />
      <Notice msg={msg} error={error} />

      <Card title="Details" className="mb-6">
        <MedicineForm medicine={medicine} categories={categories ?? []} disabled={!canEdit} />
      </Card>

      <Card title="Batches (stock)" className="mb-6">
        {batches && batches.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Batch</th>
                <th className={thClass}>Mfg</th>
                <th className={thClass}>Expiry</th>
                <th className={thClass}>Qty</th>
                <th className={thClass}>Cost</th>
                <th className={thClass}>Sale price</th>
                <th className={thClass}>Supplier</th>
                <th className={thClass}>Status</th>
                {canEdit && <th className={thClass}></th>}
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => {
                const st = statusById.get(b.id);
                const supplier = b.suppliers as unknown as { name: string } | null;
                return (
                  <tr key={b.id}>
                    <td className={tdClass}>{b.batch_no}</td>
                    <td className={tdClass}>{day(b.mfg_date)}</td>
                    <td className={tdClass}>{day(b.expiry_date)}</td>
                    <td className={tdClass}>{b.quantity}</td>
                    <td className={tdClass}>{money(b.purchase_price)}</td>
                    <td className={tdClass}>{money(b.sale_price)}</td>
                    <td className={tdClass}>{supplier?.name}</td>
                    <td className={tdClass}>
                      {st ? (
                        <Badge color={expiryColor(st.expiry_status)}>{EXPIRY_LABELS[st.expiry_status as ExpiryStatus]}</Badge>
                      ) : (
                        <Badge>Sold out</Badge>
                      )}
                    </td>
                    {canEdit && (
                      <td className={`${tdClass} whitespace-nowrap text-right`}>
                        <Link href={`/medicines/${medicine.id}?batch=${b.id}#batch-form`} className="mr-2 font-semibold text-violet-600 transition hover:text-fuchsia-600 hover:underline">Edit</Link>
                        <form action={deleteBatch} className="inline">
                          <input type="hidden" name="batch_id" value={b.id} />
                          <input type="hidden" name="medicine_id" value={medicine.id} />
                          <ConfirmButton message={`Remove batch ${b.batch_no}?`} className={dangerButtonClass}>Remove</ConfirmButton>
                        </form>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>No batches yet.</Empty>
        )}
      </Card>

      {canEdit && (
        <Card title={editing ? `Edit batch ${editing.batch_no}` : "Add batch"} className="mb-6">
          <form id="batch-form" action={saveBatch} className="grid gap-4 md:grid-cols-4" key={editing?.id ?? "new"}>
            <input type="hidden" name="medicine_id" value={medicine.id} />
            {editing && <input type="hidden" name="batch_id" value={editing.id} />}
            <div>
              <label className={labelClass}>Batch no.</label>
              <input name="batch_no" required defaultValue={editing?.batch_no ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Mfg date</label>
              <input name="mfg_date" type="date" defaultValue={editing?.mfg_date ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Expiry date</label>
              <input name="expiry_date" type="date" required defaultValue={editing?.expiry_date ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Quantity (packs)</label>
              <input name="quantity" type="number" min={0} required defaultValue={editing?.quantity ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Cost price (Rs.)</label>
              <input name="purchase_price" type="number" min={0} step="0.01" defaultValue={editing?.purchase_price ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Sale price (Rs.)</label>
              <input name="sale_price" type="number" min={0} step="0.01" required defaultValue={editing?.sale_price ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Supplier</label>
              <select name="supplier_id" defaultValue={editing?.supplier_id ?? 0} className={inputClass}>
                <option value={0}>None</option>
                {(suppliers ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <SubmitButton>{editing ? "Save batch" : "Add batch"}</SubmitButton>
              {editing && <Link href={`/medicines/${medicine.id}`} className={secondaryButtonClass}>Cancel</Link>}
            </div>
          </form>
        </Card>
      )}

      {canEdit && (
        <form action={deleteMedicine}>
          <input type="hidden" name="id" value={medicine.id} />
          <ConfirmButton message={`Remove ${medicine.name} and all its batches?`} className={dangerButtonClass}>
            Remove this medicine
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
