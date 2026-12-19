"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import { pkToday } from "@/lib/format";

export type PurchaseLine = {
  medicine_id: number;
  batch_no: string;
  mfg_date: string;
  expiry_date: string;
  quantity: number;
  unit_cost: number;
  sale_price: number;
};

export async function createPurchase(input: {
  supplierId: number;
  invoiceNo: string;
  lines: PurchaseLine[];
}): Promise<{ error?: string; purchaseId?: number }> {
  await requireRole(CAN.editInventory);
  if (!input.supplierId) return { error: "Choose a supplier." };
  if (input.lines.length === 0) return { error: "Add at least one item." };
  for (const [i, l] of input.lines.entries()) {
    const row = `Row ${i + 1}: `;
    if (!l.medicine_id) return { error: row + "choose a medicine." };
    if (!l.batch_no.trim()) return { error: row + "enter the batch number." };
    if (!l.expiry_date) return { error: row + "enter the expiry date." };
    if (l.expiry_date < pkToday()) return { error: row + "this batch has already expired; expired stock cannot be purchased." };
    if (l.mfg_date && l.mfg_date >= l.expiry_date) return { error: row + "manufacturing date must be before expiry." };
    if (!(l.quantity > 0)) return { error: row + "quantity must be more than 0." };
    if (l.unit_cost < 0 || l.sale_price < 0) return { error: row + "prices cannot be negative." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_purchase", {
    p_supplier_id: input.supplierId,
    p_items: input.lines,
    p_invoice_no: input.invoiceNo,
  });
  if (error) return { error: error.message };
  revalidatePath("/purchases");
  revalidatePath("/medicines");
  return { purchaseId: data as number };
}
