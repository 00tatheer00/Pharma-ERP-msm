"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";

export async function createSale(input: {
  items: { batch_id: number; quantity: number }[];
  customerName: string;
  customerPhone: string;
  discount: number;
  doctorName: string;
  notes: string;
}): Promise<{ error?: string; saleId?: number }> {
  await requireRole(CAN.sell);
  if (input.items.length === 0) return { error: "Add at least one medicine to the bill." };
  if (input.items.some((i) => !Number.isInteger(i.quantity) || i.quantity <= 0))
    return { error: "Every quantity must be a whole number above 0." };
  if (input.discount < 0) return { error: "Discount cannot be negative." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_sale", {
    p_items: input.items,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_discount: input.discount,
    p_doctor_name: input.doctorName,
    p_prescription_notes: input.notes,
  });
  if (error) return { error: error.message };
  revalidatePath("/sales");
  revalidatePath("/medicines");
  revalidatePath("/dashboard");
  return { saleId: data as number };
}
