"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { field } from "@/lib/format";
import { logActivity } from "@/lib/log";
import { dbMessage, done, fail } from "@/lib/redirects";
import { CAN } from "@/lib/types";

function supplierFrom(form: FormData) {
  return {
    name: field(form, "name"),
    phone: field(form, "phone"),
    email: field(form, "email"),
    address: field(form, "address"),
  };
}

export async function saveSupplier(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = field(form, "id");
  const supplier = supplierFrom(form);
  if (!supplier.name) fail("/suppliers", "Enter the supplier's name.");

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("suppliers").update(supplier).eq("id", Number(id))
    : await supabase.from("suppliers").insert(supplier);
  if (error) fail("/suppliers", dbMessage(error));
  await logActivity(id ? "supplier.update" : "supplier.create", { name: supplier.name });
  revalidatePath("/suppliers");
  done("/suppliers", `Supplier "${supplier.name}" saved.`);
}

export async function deleteSupplier(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = Number(form.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").delete().eq("id", id);
  if (error) fail("/suppliers", dbMessage(error));
  await logActivity("supplier.delete", { id });
  revalidatePath("/suppliers");
  done("/suppliers", "Supplier removed.");
}
