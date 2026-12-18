"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { field, numberField } from "@/lib/format";
import { logActivity } from "@/lib/log";
import { dbMessage, done, fail } from "@/lib/redirects";
import { CAN } from "@/lib/types";

function medicineFrom(form: FormData) {
  const category = numberField(form, "category_id");
  return {
    name: field(form, "name"),
    generic_name: field(form, "generic_name"),
    strength: field(form, "strength"),
    dosage_form: field(form, "dosage_form"),
    category_id: category && category > 0 ? category : null,
    barcode: field(form, "barcode"),
    reorder_level: numberField(form, "reorder_level") ?? 10,
  };
}

export async function saveMedicine(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = field(form, "id");
  const back = id ? `/medicines/${id}` : "/medicines/new";
  const medicine = medicineFrom(form);
  if (!medicine.name) fail(back, "Enter the medicine name.");
  if (medicine.reorder_level < 0) fail(back, "Reorder level cannot be negative.");

  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("medicines").update(medicine).eq("id", Number(id));
    if (error) fail(back, dbMessage(error));
    await logActivity("medicine.update", { id: Number(id), name: medicine.name });
    revalidatePath("/medicines");
    done(back, "Medicine saved.");
  }

  const { data, error } = await supabase.from("medicines").insert(medicine).select("id").single();
  if (error || !data) fail(back, dbMessage(error ?? { message: "Could not save." }));
  await logActivity("medicine.create", { id: data.id, name: medicine.name });
  revalidatePath("/medicines");
  done(`/medicines/${data.id}`, "Medicine added. Now add its first batch below.");
}

export async function deleteMedicine(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = Number(form.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("medicines").delete().eq("id", id);
  if (error) fail(`/medicines/${id}`, dbMessage(error));
  await logActivity("medicine.delete", { id });
  revalidatePath("/medicines");
  done("/medicines", "Medicine removed.");
}

export async function saveBatch(form: FormData) {
  await requireRole(CAN.editInventory);
  const medicineId = Number(form.get("medicine_id"));
  const back = `/medicines/${medicineId}`;
  const batchId = field(form, "batch_id");
  const supplier = numberField(form, "supplier_id");
  const batch = {
    medicine_id: medicineId,
    batch_no: field(form, "batch_no"),
    mfg_date: field(form, "mfg_date"),
    expiry_date: field(form, "expiry_date"),
    quantity: numberField(form, "quantity") ?? 0,
    purchase_price: numberField(form, "purchase_price") ?? 0,
    sale_price: numberField(form, "sale_price") ?? 0,
    supplier_id: supplier && supplier > 0 ? supplier : null,
  };
  if (!batch.batch_no || !batch.expiry_date) fail(back, "Batch number and expiry date are required.");
  if (batch.mfg_date && batch.mfg_date >= batch.expiry_date) fail(back, "Manufacturing date must be before the expiry date.");
  if (batch.quantity < 0 || batch.sale_price < 0 || batch.purchase_price < 0) fail(back, "Numbers cannot be negative.");

  const supabase = await createClient();
  const { error } = batchId
    ? await supabase.from("batches").update(batch).eq("id", Number(batchId))
    : await supabase.from("batches").insert(batch);
  if (error) fail(back, dbMessage(error));
  await logActivity(batchId ? "batch.update" : "batch.create", { medicine_id: medicineId, batch_no: batch.batch_no });
  revalidatePath(back);
  done(back, `Batch ${batch.batch_no} saved.`);
}

export async function deleteBatch(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = Number(form.get("batch_id"));
  const medicineId = Number(form.get("medicine_id"));
  const supabase = await createClient();
  const { error } = await supabase.from("batches").delete().eq("id", id);
  if (error) fail(`/medicines/${medicineId}`, dbMessage(error));
  await logActivity("batch.delete", { id });
  revalidatePath(`/medicines/${medicineId}`);
  done(`/medicines/${medicineId}`, "Batch removed.");
}
