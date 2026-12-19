"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

const NO_KEY = "Add SUPABASE_SERVICE_ROLE_KEY to the app's environment variables to manage staff accounts here.";

export async function createStaff(form: FormData) {
  await requireRole(CAN.admin);
  const admin = createAdminClient();
  if (!admin) fail("/users", NO_KEY);
  const email = field(form, "email")?.toLowerCase();
  const password = field(form, "password") ?? "";
  const fullName = field(form, "full_name") ?? "";
  const role = field(form, "role") as Role | null;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("/users", "Enter a valid email.");
  if (password.length < 8) fail("/users", "The password must be at least 8 characters.");
  if (!role || !ROLES.includes(role)) fail("/users", "Choose a role.");

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) fail("/users", error?.message ?? "Could not create the account.");
  // The profile row is created by the sign-up trigger; set the name and role.
  const { error: profileError } = await admin
    .from("profiles")
    .update({ full_name: fullName, role })
    .eq("id", data.user.id);
  if (profileError) fail("/users", "Account created, but the role could not be set: " + profileError.message);
  await logActivity("user.create", { id: data.user.id, email, role });
  revalidatePath("/users");
  done("/users", `Account created for ${email}. They can sign in now.`);
}

export async function resetPassword(form: FormData) {
  await requireRole(CAN.admin);
  const admin = createAdminClient();
  if (!admin) fail("/users", NO_KEY);
  const id = field(form, "id");
  const password = field(form, "password") ?? "";
  if (!id) fail("/users", "Choose the staff member.");
  if (password.length < 8) fail("/users", "The new password must be at least 8 characters.");
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) fail("/users", error.message);
  await logActivity("user.reset_password", { id });
  done("/users", "Password changed.");
}
