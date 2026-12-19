"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/log";
import { done, fail } from "@/lib/redirects";

/** Number of admin accounts, or null when the service role key is not set. */
export async function countAdmins(): Promise<number | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { count, error } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
  return error ? null : (count ?? 0);
}

/**
 * New accounts start as Cashier. While the system has no admin at all, the
 * signed-in user can make themselves the first admin. Once one admin exists,
 * only an admin can change roles (Users and roles page).
 */
export async function becomeFirstAdmin() {
  const me = await requireProfile();
  const admin = createAdminClient();
  if (!admin) fail("/dashboard", "SUPABASE_SERVICE_ROLE_KEY is not set in Vercel, so the role cannot be changed here.");
  const admins = await countAdmins();
  if (admins !== 0) fail("/dashboard", "An admin already exists. Ask the admin to change your role in Users and roles.");
  // Upsert: accounts made before the database setup have no profile row yet.
  const { error } = await admin
    .from("profiles")
    .upsert({ id: me.id, full_name: me.full_name.includes("@") ? "" : me.full_name, role: "admin" }, { onConflict: "id" });
  if (error) fail("/dashboard", error.message);
  await logActivity("user.first_admin", { id: me.id });
  revalidatePath("/", "layout");
  done("/dashboard", "You are now the admin. You can load demo data and manage staff.");
}
