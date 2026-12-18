import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import { Card, PageHeader, secondaryButtonClass } from "@/components/ui";
import { PurchaseForm } from "./purchase-form";

export default async function NewPurchasePage() {
  await requireRole(CAN.editInventory);
  const supabase = await createClient();
  const [{ data: suppliers }, { data: medicines }] = await Promise.all([
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("medicines").select("id, name, strength").order("name"),
  ]);

  return (
    <>
      <PageHeader
        title="New purchase"
        subtitle="Stock received from a supplier. A batch number that already exists for the medicine gets the quantity added."
        actions={<Link href="/purchases" className={secondaryButtonClass}>Cancel</Link>}
      />
      <Card>
        <PurchaseForm
          suppliers={suppliers ?? []}
          medicines={(medicines ?? []).map((m) => ({ id: m.id, name: `${m.name} ${m.strength ?? ""}`.trim() }))}
        />
      </Card>
    </>
  );
}
