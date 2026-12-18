import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import { Card, Notice, PageHeader } from "@/components/ui";
import { MedicineForm } from "../medicine-form";

export default async function NewMedicinePage({ searchParams }: PageProps<"/medicines/new">) {
  await requireRole(CAN.editInventory);
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id, name").order("name");

  return (
    <>
      <PageHeader title="Add medicine" subtitle="Add the medicine first; stock is added as batches" />
      <Notice error={error} />
      <Card>
        <MedicineForm categories={categories ?? []} />
      </Card>
    </>
  );
}
