"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { field } from "@/lib/format";
import { logActivity } from "@/lib/log";
import { dbMessage, done, fail } from "@/lib/redirects";
import { CAN, ROLES, type Role } from "@/lib/types";

export async function updateUser(form: FormData) {
  const me = await requireRole(CAN.admin);
  const id = field(form, "id");
  const role = field(form, "role") as Role | null;
  const fullName = field(form, "full_name") ?? "";
  if (!id || !role || !ROLES.includes(role)) fail("/users", "Choose a valid role.");
  if (id === me.id && role !== "admin") fail("/users", "You cannot remove your own admin role.");

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ role, full_name: fullName }).eq("id", id);
  if (error) fail("/users", dbMessage(error));
  await logActivity("user.update", { id, role });
  revalidatePath("/users");
  done("/users", "User updated.");
}
