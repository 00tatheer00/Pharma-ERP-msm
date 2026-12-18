import { requireProfile, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import { Card, Empty, Notice, PageHeader, dangerButtonClass, inputClass, tableClass, tdClass, thClass } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/submit-button";
import { addCategory, deleteCategory } from "./actions";

export default async function CategoriesPage({ searchParams }: PageProps<"/categories">) {
  const profile = await requireProfile();
  const canEdit = hasRole(profile, CAN.editInventory);
  const { msg, error } = await searchParams;
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id, name").order("name");

  return (
    <>
      <PageHeader title="Categories" subtitle="Groups of medicines, such as painkillers or antibiotics" />
      <Notice msg={msg} error={error} />
      {canEdit && (
        <Card className="mb-6">
          <form action={addCategory} className="flex gap-3">
            <input name="name" placeholder="New category name" required className={inputClass} />
            <SubmitButton>Add</SubmitButton>
          </form>
        </Card>
      )}
      <Card>
        {categories && categories.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Name</th>
                {canEdit && <th className={thClass}></th>}
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td className={tdClass}>{c.name}</td>
                  {canEdit && (
                    <td className={`${tdClass} text-right`}>
                      <form action={deleteCategory}>
                        <input type="hidden" name="id" value={c.id} />
                        <ConfirmButton message={`Remove category "${c.name}"?`} className={dangerButtonClass}>
                          Remove
                        </ConfirmButton>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No categories yet.</Empty>
        )}
      </Card>
    </>
  );
}
