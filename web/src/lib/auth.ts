import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

/** The signed-in user's profile, or null. */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .single();
  return (data as Profile | null) ?? { id: user.id, full_name: user.email ?? "", role: "cashier" };
}

/** Sends the visitor to /login unless signed in. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  return profile;
}

/** Sends the user to the dashboard unless they have one of the roles. */
export async function requireRole(roles: Role[]): Promise<Profile> {
  const profile = await requireProfile();
  if (!roles.includes(profile.role)) {
    redirect("/dashboard?error=" + encodeURIComponent("You do not have access to that page."));
  }
  return profile;
}

export function hasRole(profile: Profile, roles: Role[]) {
  return roles.includes(profile.role);
}
