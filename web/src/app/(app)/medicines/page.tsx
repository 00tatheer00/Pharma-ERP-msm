import Link from "next/link";
import { requireProfile, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import { Badge, Card, Empty, Notice, PageHeader, buttonClass, inputClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";

export default async function MedicinesPage({ searchParams }: PageProps<"/medicines">) {
  const profile = await requireProfile();
  const { msg, error, q, low } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  const supabase = await createClient();

  let query = supabase
    .from("medicines")
    .select("id, name, generic_name, strength, dosage_form, reorder_level, categories(name)")
    .order("name");
  if (search) {
    // Quote the values so commas, brackets or dots in the search can't break the filter.
    const s = search.replace(/["\\%*]/g, "");
    query = query.or(`name.ilike."%${s}%",generic_name.ilike."%${s}%",barcode.eq."${s}"`);
  }
  const [{ data: medicines }, { data: stock }] = await Promise.all([
    query,
    supabase.from("medicine_stock").select("medicine_id, usable_quantity, low_stock"),
  ]);
  const stockById = new Map((stock ?? []).map((s) => [s.medicine_id, s]));
  const rows = (medicines ?? []).filter((m) => low !== "1" || stockById.get(m.id)?.low_stock);

  return (
    <>
      <PageHeader
        title="Medicines and stock"
        subtitle="Usable stock counts only batches that have not expired"
        actions={
          hasRole(profile, CAN.editInventory) && (
            <Link href="/medicines/new" className={buttonClass}>Add medicine</Link>
          )
        }
      />
      <Notice msg={msg} error={error} />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={search} placeholder="Search by brand, generic name or barcode" className={inputClass} />
        <button className={secondaryButtonClass}>Search</button>
        <Link href={low === "1" ? "/medicines" : "/medicines?low=1"} className={secondaryButtonClass}>
          {low === "1" ? "Show all" : "Low stock only"}
        </Link>
      </form>
      <Card>
        {rows.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Medicine</th>
                <th className={thClass}>Generic</th>
                <th className={thClass}>Form</th>
                <th className={thClass}>Category</th>
                <th className={thClass}>Usable stock</th>
                <th className={thClass}>Reorder at</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const s = stockById.get(m.id);
                const category = m.categories as unknown as { name: string } | null;
                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className={tdClass}>
                      <Link href={`/medicines/${m.id}`} className="font-semibold text-violet-700 transition hover:text-fuchsia-600 hover:underline">
                        {m.name} {m.strength}
                      </Link>
                    </td>
                    <td className={tdClass}>{m.generic_name}</td>
                    <td className={tdClass}>{m.dosage_form}</td>
                    <td className={tdClass}>{category?.name}</td>
                    <td className={tdClass}>
                      {s?.usable_quantity ?? 0}{" "}
                      {s?.low_stock && <Badge color="orange">Low</Badge>}
                    </td>
                    <td className={tdClass}>{m.reorder_level}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>{search || low === "1" ? "No medicines match." : "No medicines yet."}</Empty>
        )}
      </Card>
    </>
  );
}
