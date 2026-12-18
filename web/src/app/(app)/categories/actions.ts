"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { field } from "@/lib/format";
import { logActivity } from "@/lib/log";
import { dbMessage, done, fail } from "@/lib/redirects";
import { CAN } from "@/lib/types";

export async function addCategory(form: FormData) {
  await requireRole(CAN.editInventory);
  const name = field(form, "name");
  if (!name) fail("/categories", "Enter a category name.");

  const supabase = await createClient();
  const { error } = await supabase.from("categories").insert({ name });
  if (error) fail("/categories", dbMessage(error));
  await logActivity("category.create", { name });
  revalidatePath("/categories");
  done("/categories", `Category "${name}" added.`);
}

export async function deleteCategory(form: FormData) {
  await requireRole(CAN.editInventory);
  const id = Number(form.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) fail("/categories", dbMessage(error));
  await logActivity("category.delete", { id });
  revalidatePath("/categories");
  done("/categories", "Category removed.");
}
