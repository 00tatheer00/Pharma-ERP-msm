import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "./actions";
import { getProfile } from "@/lib/auth";
import { Notice, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const hasKeys = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (hasKeys && (await getProfile())) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold">Smart Pharmacy</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in to continue</p>
        </div>
        <Notice error={error} />
        {!hasKeys && (
          <Notice error={"Supabase keys are missing. See the setup page."} />
        )}
        <form action={signIn} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label className={labelClass} htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required autoComplete="email" className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required autoComplete="current-password" className={inputClass} />
          </div>
          <SubmitButton className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
            Sign in
          </SubmitButton>
        </form>
        <p className="mt-4 text-center text-xs text-slate-500">
          New staff accounts are created by the admin. <Link href="/setup" className="underline">Setup status</Link>
        </p>
      </div>
    </main>
  );
}
