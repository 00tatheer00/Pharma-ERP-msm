import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with the service role key, for the admin's staff tools only
 * (creating accounts, resetting passwords). Server-side only: the key is read
 * from SUPABASE_SERVICE_ROLE_KEY, which must never start with NEXT_PUBLIC_.
 * Returns null when the key is not set.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (typeof window !== "undefined" || !url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
