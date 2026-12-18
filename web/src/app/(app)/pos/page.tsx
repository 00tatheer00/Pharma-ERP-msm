import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import { pkToday } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { Pos, type SellableBatch } from "./pos";

export default async function PosPage() {
  await requireRole(CAN.sell);
  const supabase = await createClient();
  const today = pkToday();
  const { data } = await supabase
    .from("batches")
    .select("id, batch_no, expiry_date, quantity, sale_price, medicines(name, strength, generic_name, barcode)")
    .gt("quantity", 0)
    .gte("expiry_date", today)
    .order("expiry_date");

  const batches: SellableBatch[] = (data ?? []).map((b) => {
    const m = b.medicines as unknown as { name: string; strength: string | null; generic_name: string | null; barcode: string | null };
    return {
      batch_id: b.id,
      medicine: `${m.name} ${m.strength ?? ""}`.trim(),
      generic: m.generic_name,
      barcode: m.barcode,
      batch_no: b.batch_no,
      expiry_date: b.expiry_date,
      quantity: b.quantity,
      sale_price: Number(b.sale_price),
    };
  });

  return (
    <>
      <PageHeader title="New sale" subtitle="Point of sale" />
      <Pos batches={batches} />
    </>
  );
}
