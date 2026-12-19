import { createClient } from "@/lib/supabase/server";
import { getUserClaims } from "@/lib/auth";

/** Records who did what, for the admin's activity log. Never blocks the action. */
export async function logActivity(action: string, details: Record<string, unknown> = {}) {
  try {
    const user = await getUserClaims();
    if (!user) return;
    const supabase = await createClient();
    await supabase.from("activity_logs").insert({ user_id: user.id, action, details });
  } catch {
    // Logging must not break the user's action.
  }
}
