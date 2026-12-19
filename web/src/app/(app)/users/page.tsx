import { KeyRound, UserPlus } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { day } from "@/lib/format";
import { CAN, ROLES, ROLE_LABELS } from "@/lib/types";
import { Card, Notice, PageHeader, inputClass, labelClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createStaff, resetPassword, updateUser } from "./actions";

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  await requireRole(CAN.admin);
  const { msg, error } = await searchParams;
  const supabase = await createClient();
  const admin = createAdminClient();
  const [{ data: users }, authUsers] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role, created_at").order("created_at"),
    admin ? admin.auth.admin.listUsers({ page: 1, perPage: 1000 }) : Promise.resolve(null),
  ]);
  const emails = new Map((authUsers?.data?.users ?? []).map((u) => [u.id, u.email ?? ""]));

  return (
    <>
      <PageHeader title="Users and roles" subtitle="Each role sees only the pages it needs" />
      <Notice msg={msg} error={error} />

      {admin ? (
        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <Card title={<span className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-fuchsia-600" /> Add staff member</span>}>
            <form action={createStaff} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="new-name">Full name</label>
                <input id="new-name" name="full_name" required className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="new-email">Email</label>
                <input id="new-email" name="email" type="email" required autoComplete="off" className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="new-password">Password</label>
                <input id="new-password" name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="new-role">Role</label>
                <select id="new-role" name="role" defaultValue="cashier" className={inputClass}>
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
              </div>
              <div className="flex items-end">
                <SubmitButton>Create account</SubmitButton>
              </div>
            </form>
          </Card>
          <Card title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-fuchsia-600" /> Reset a password</span>}>
            <form action={resetPassword} className="grid gap-3">
              <div>
                <label className={labelClass} htmlFor="reset-id">Staff member</label>
                <select id="reset-id" name="id" required className={inputClass}>
                  {(users ?? []).map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name || emails.get(u.id) || u.id}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="reset-password">New password</label>
                <input id="reset-password" name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
              </div>
              <div>
                <SubmitButton className={secondaryButtonClass}>Change password</SubmitButton>
              </div>
            </form>
          </Card>
        </div>
      ) : (
        <Card className="mb-6">
          <p className="text-sm text-slate-700">
            To add staff from here, add <b>SUPABASE_SERVICE_ROLE_KEY</b> (Supabase → Project Settings → API keys →
            service_role / secret) to the app&apos;s environment variables in Vercel, then redeploy. Until then, add them in
            Supabase under <b>Authentication → Users → Add user</b> and set their name and role below.
          </p>
        </Card>
      )}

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
                  <form action={updateUser} className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[2fr_2fr_1fr_auto]">
                    <input type="hidden" name="id" value={u.id} />
                    <div>
                      <input name="full_name" defaultValue={u.full_name} placeholder="Full name" aria-label="Full name" className={inputClass} />
                      {emails.get(u.id) && <p className="mt-1 px-1 text-xs text-slate-500">{emails.get(u.id)}</p>}
                    </div>
                    <select name="role" defaultValue={u.role} aria-label="Role" className={inputClass}>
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
