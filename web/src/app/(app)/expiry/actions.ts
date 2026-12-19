"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/log";
import { dbMessage, done, fail } from "@/lib/redirects";
import { CAN } from "@/lib/types";

/** Removes an expired batch from stock (quantity to 0) after it is disposed of or returned. */
export async function writeOffBatch(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = Number(form.get("batch_id"));
  const back = "/expiry?show=expired";
  const supabase = await createClient();

  const { data: batch } = await supabase
    .from("batch_expiry")
    .select("batch_id, medicine_name, batch_no, quantity, expiry_status")
    .eq("batch_id", id)
    .maybeSingle();
  if (!batch) fail(back, "Batch not found.");
  if (batch.expiry_status !== "expired") fail(back, "Only expired batches can be written off here.");

  const { error } = await supabase.from("batches").update({ quantity: 0 }).eq("id", id);
  if (error) fail(back, dbMessage(error));
  await logActivity("batch.write_off", { batch_id: id, batch_no: batch.batch_no, quantity: batch.quantity });
  revalidatePath("/expiry");
  revalidatePath("/dashboard");
  done(back, `Written off ${batch.quantity} of ${batch.medicine_name} (batch ${batch.batch_no}).`);
}
