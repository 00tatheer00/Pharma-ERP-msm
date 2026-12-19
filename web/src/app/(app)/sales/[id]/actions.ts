"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { field, money } from "@/lib/format";
import { done, fail } from "@/lib/redirects";
import { CAN } from "@/lib/types";

/** Takes items back from a bill: stock goes back to the batch and the refund is recorded. */
export async function returnItems(form: FormData) {
  await requireRole(CAN.returns);
  const saleId = Number(form.get("sale_id"));
  const back = `/sales/${saleId}`;
  const items: { sale_item_id: number; quantity: number }[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("qty_")) continue;
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 0) fail(back, "Quantities must be whole numbers.");
    if (quantity > 0) items.push({ sale_item_id: Number(key.slice(4)), quantity });
  }
  if (items.length === 0) fail(back, "Enter how many of each item is being returned.");

  const supabase = await createClient();
  const { data: returnId, error } = await supabase.rpc("return_sale", {
    p_sale_id: saleId,
    p_items: items,
    p_reason: field(form, "reason"),
  });
  if (error) {
    const missing = /return_sale/.test(error.message) && /(find|exist)/i.test(error.message);
    fail(back, missing ? "Returns need supabase/migrations/0005_returns_and_demo_tools.sql." : error.message);
  }
  const { data: ret } = await supabase.from("sale_returns").select("refund").eq("id", returnId as number).single();
  revalidatePath("/sales");
  revalidatePath("/dashboard");
  revalidatePath("/medicines");
  done(back, `Items returned. Refund ${money(ret?.refund ?? 0)}.`);
}
