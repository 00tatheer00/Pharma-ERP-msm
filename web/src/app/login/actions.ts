"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { field } from "@/lib/format";
import { logActivity } from "@/lib/log";

export async function signIn(form: FormData) {
  const email = field(form, "email");
  const password = field(form, "password");
  if (!email || !password) {
    redirect("/login?error=" + encodeURIComponent("Enter your email and password."));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    redirect("/login?error=" + encodeURIComponent("Wrong email or password."));
  }
  await logActivity("auth.sign_in");
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
