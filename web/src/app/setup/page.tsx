import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

type Check = { label: string; ok: boolean; detail: string };

async function runChecks(): Promise<Check[]> {
  await connection(); // check on every request, not at build time
  const hasEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  const checks: Check[] = [
    {
      label: "Supabase keys in .env.local",
      ok: hasEnv,
      detail: hasEnv ? "Found" : "Copy .env.example to .env.local and add your keys",
    },
  ];
  if (!hasEnv) return checks;

  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .select("id", { count: "exact", head: true });
  checks.push({
    label: "Database tables",
    ok: !error,
    detail: error
      ? `Run supabase/migrations/0001_init.sql in the Supabase SQL editor (${error.message})`
      : "Connected",
  });

  const aiUrl = process.env.AI_SERVICE_URL ?? "http://localhost:8000";
  let aiOk = false;
  try {
    const res = await fetch(`${aiUrl}/health`, { cache: "no-store" });
    aiOk = res.ok;
  } catch {
    aiOk = false;
  }
  checks.push({
    label: "Python AI service",
    ok: aiOk,
    detail: aiOk ? `Running at ${aiUrl}` : `Not reachable at ${aiUrl}; start it from the ai-service folder`,
  });

  return checks;
}

async function SetupStatus() {
  const checks = await runChecks();

  return (
    <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {checks.map((c) => (
        <li key={c.label} className="flex items-start gap-3 px-4 py-3">
          <span className={c.ok ? "text-green-600" : "text-red-600"}>
            {c.ok ? "✓" : "✗"}
          </span>
          <div>
            <p className="font-medium">{c.label}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{c.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Smart Pharmacy Management System
        </h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Inventory, sales, AI shelf scanning and OCR expiry alerts.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-medium">Setup status</h2>
        <Suspense fallback={<p className="text-sm text-zinc-500">Checking…</p>}>
          <SetupStatus />
        </Suspense>
      </section>
    </main>
  );
}
