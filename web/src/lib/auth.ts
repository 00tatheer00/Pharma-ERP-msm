import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

/**
 * The signed-in user's id and email, from the verified login token.
 * getClaims() checks the token locally when the project uses asymmetric
 * signing keys (no network call); otherwise it asks Supabase, like getUser().
 * cache() makes the layout, the page and server actions share one check per request.
 */
export const getUserClaims = cache(async (): Promise<{ id: string; email: string } | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) return null;
  return { id: sub, email: String(data.claims.email ?? "") };
});

/** The signed-in user's profile, or null. One lookup per request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUserClaims();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .maybeSingle();
  if (data) return data as Profile;
  // No profile: treated as Cashier, with the reason shown on every page.
  const problem = error
    ? /permission denied/i.test(error.message)
      ? `The app is not allowed to read the tables (${error.message}). Run supabase/migrations/0007_grants.sql in this project.`
      : `The app cannot read the profiles table (${error.message}). The database tables are probably not set up in this project.`
    : `The account ${user.email} has no row in the profiles table.`;
  return { id: user.id, full_name: user.email, role: "cashier", problem };
});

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
