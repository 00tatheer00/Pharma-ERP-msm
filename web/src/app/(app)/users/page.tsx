import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { day } from "@/lib/format";
import { CAN, ROLES, ROLE_LABELS } from "@/lib/types";
import { Card, Notice, PageHeader, inputClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { updateUser } from "./actions";

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  await requireRole(CAN.admin);
  const { msg, error } = await searchParams;
  const supabase = await createClient();
  const { data: users } = await supabase.from("profiles").select("id, full_name, role, created_at").order("created_at");

  return (
    <>
      <PageHeader title="Users and roles" subtitle="Each role sees only the pages it needs" />
      <Notice msg={msg} error={error} />
      <Card className="mb-6">
        <p className="text-sm text-slate-700">
          To add a staff member: in Supabase, open <b>Authentication → Users → Add user</b>, enter their email and a
          password, then set their name and role here. New users start as Cashier.
        </p>
      </Card>
      <Card>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>Name</th>
              <th className={thClass}>Role</th>
              <th className={thClass}>Joined</th>
              <th className={thClass}></th>
            </tr>
          </thead>
          <tbody>
            {(users ?? []).map((u) => (
              <tr key={u.id}>
                <td className={tdClass} colSpan={4}>
                  <form action={updateUser} className="grid grid-cols-[2fr_2fr_1fr_auto] items-center gap-3">
                    <input type="hidden" name="id" value={u.id} />
                    <input name="full_name" defaultValue={u.full_name} placeholder="Full name" className={inputClass} />
                    <select name="role" defaultValue={u.role} className={inputClass}>
                      {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                    </select>
                    <span className="text-slate-600">{day(u.created_at)}</span>
                    <SubmitButton className={secondaryButtonClass}>Save</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
