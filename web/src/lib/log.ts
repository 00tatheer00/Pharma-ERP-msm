import { createClient } from "@/lib/supabase/server";

/** Records who did what, for the admin's activity log. Never blocks the action. */
export async function logActivity(action: string, details: Record<string, unknown> = {}) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("activity_logs").insert({ user_id: user.id, action, details });
  } catch {
    // Logging must not break the user's action.
  }
}
