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
  { icon: ScanLine, text: "AI shelf scanning and expiry-date OCR" },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const hasKeys = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (hasKeys && (await getProfile())) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-violet-700 via-fuchsia-600 to-pink-500 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-24 -right-10 h-96 w-96 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30">
            <Pill className="h-6 w-6" />
          </div>
          <p className="text-xl font-extrabold">Smart Pharmacy</p>
        </div>
        <div className="relative">
          <h1 className="text-4xl font-extrabold leading-tight">Run your pharmacy smarter.</h1>
          <p className="mt-3 max-w-md text-white/85">Stock, sales, expiry and AI scanning in one place.</p>
          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 ring-1 ring-white/20 backdrop-blur transition hover:translate-x-1 hover:bg-white/20"
              >
                <Icon className="h-5 w-5 text-amber-200" />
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
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/30 lg:hidden">
              <Pill className="h-7 w-7" />
            </div>
            <h2 className="bg-gradient-to-r from-violet-700 to-fuchsia-600 bg-clip-text text-3xl font-extrabold text-transparent">
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-slate-600">Sign in to continue</p>
          </div>
          <Notice error={error} />
          {!hasKeys && <Notice error={"Supabase keys are missing. See the setup page."} />}
          <form
            action={signIn}
            className="space-y-4 rounded-2xl bg-white/90 p-6 shadow-xl shadow-violet-200/60 ring-1 ring-violet-100 backdrop-blur"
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
            <Link href="/setup" className="font-semibold text-violet-700 hover:text-fuchsia-600 hover:underline">
              Setup status
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
