import Link from "next/link";
import { requireProfile, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CAN } from "@/lib/types";
import {
  Card, Empty, Notice, PageHeader, dangerButtonClass, inputClass, labelClass, secondaryButtonClass,
  tableClass, tdClass, thClass,
} from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/submit-button";
import { deleteSupplier, saveSupplier } from "./actions";

export default async function SuppliersPage({ searchParams }: PageProps<"/suppliers">) {
  const profile = await requireProfile();
  const canEdit = hasRole(profile, CAN.editInventory);
  const { msg, error, edit } = await searchParams;
  const supabase = await createClient();
  const { data: suppliers } = await supabase.from("suppliers").select("id, name, phone, email, address").order("name");
  const editing = suppliers?.find((s) => String(s.id) === edit);

  return (
    <>
      <PageHeader title="Suppliers" subtitle="Companies and distributors you buy stock from" />
      <Notice msg={msg} error={error} />
      {canEdit && (
        <Card title={editing ? `Edit ${editing.name}` : "Add supplier"} className="mb-6">
          <form action={saveSupplier} className="grid gap-4 md:grid-cols-2" key={editing?.id ?? "new"}>
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <label className={labelClass}>Name</label>
              <input name="name" required defaultValue={editing?.name ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input name="phone" defaultValue={editing?.phone ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input name="email" type="email" defaultValue={editing?.email ?? ""} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Address</label>
              <input name="address" defaultValue={editing?.address ?? ""} className={inputClass} />
            </div>
            <div className="flex gap-2 md:col-span-2">
              <SubmitButton>{editing ? "Save changes" : "Add supplier"}</SubmitButton>
              {editing && <Link href="/suppliers" className={secondaryButtonClass}>Cancel</Link>}
            </div>
          </form>
        </Card>
      )}
      <Card>
        {suppliers && suppliers.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Name</th>
                <th className={thClass}>Phone</th>
                <th className={thClass}>Email</th>
                <th className={thClass}>Address</th>
                {canEdit && <th className={thClass}></th>}
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className={tdClass}>{s.name}</td>
                  <td className={tdClass}>{s.phone}</td>
                  <td className={tdClass}>{s.email}</td>
                  <td className={tdClass}>{s.address}</td>
                  {canEdit && (
                    <td className={`${tdClass} whitespace-nowrap text-right`}>
                      <Link href={`/suppliers?edit=${s.id}`} className="mr-2 text-sm font-semibold text-violet-600 transition hover:text-fuchsia-600 hover:underline">Edit</Link>
                      <form action={deleteSupplier} className="inline">
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton message={`Remove supplier "${s.name}"?`} className={dangerButtonClass}>Remove</ConfirmButton>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No suppliers yet.</Empty>
        )}
      </Card>
    </>
  );
}
