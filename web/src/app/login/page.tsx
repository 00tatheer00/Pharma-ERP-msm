import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarClock, Pill, ScanLine, ShoppingCart } from "lucide-react";
import { signIn } from "./actions";
import { getProfile } from "@/lib/auth";
import { Notice, buttonClass, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const FEATURES = [
  { icon: ShoppingCart, text: "Fast point of sale with printed invoices" },
  { icon: CalendarClock, text: "Expiry alerts at 30, 60 and 90 days" },
  { icon: ScanLine, text: "Shelf photo scanning and expiry-date reading" },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const hasKeys = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (hasKeys && (await getProfile())) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-600">
            <Pill className="h-6 w-6" />
          </div>
          <p className="text-xl font-extrabold">Smart Pharmacy</p>
        </div>
        <div className="relative">
          <h1 className="text-4xl font-bold leading-tight">Smart Pharmacy Management System</h1>
          <p className="mt-3 max-w-md text-slate-300">Stock, sales, purchases, expiry tracking and reports for a retail pharmacy.</p>
          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="flex items-center gap-3 text-slate-200"
              >
                <Icon className="h-5 w-5 text-blue-400" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">BSSE Final Year Project · KUST</p>
      </section>

      <section className="flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-lg bg-blue-600 text-white lg:hidden">
              <Pill className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
            <p className="mt-1 text-sm text-slate-600">Use the account given to you by the admin.</p>
          </div>
          <Notice error={error} />
          {!hasKeys && <Notice error={"Supabase keys are missing. See the setup page."} />}
          <form
            action={signIn}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div>
              <label className={labelClass} htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required autoComplete="email" className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="password">Password</label>
              <input id="password" name="password" type="password" required autoComplete="current-password" className={inputClass} />
            </div>
            <SubmitButton className={`${buttonClass} w-full py-2.5`}>Sign in</SubmitButton>
          </form>
          <p className="mt-4 text-center text-xs text-slate-500">
            New staff accounts are created by the admin.{" "}
            <Link href="/setup" className="font-semibold text-blue-700 hover:text-blue-900 hover:underline">
              Setup status
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
