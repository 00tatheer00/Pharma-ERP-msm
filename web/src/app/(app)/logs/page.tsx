import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime } from "@/lib/format";
import { CAN } from "@/lib/types";
import { Card, Empty, PageHeader, tableClass, tdClass, thClass } from "@/components/ui";

export default async function LogsPage() {
  await requireRole(CAN.admin);
  const supabase = await createClient();
  const [{ data: logs }, { data: users }] = await Promise.all([
    supabase.from("activity_logs").select("id, user_id, action, details, created_at").order("created_at", { ascending: false }).limit(300),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = new Map((users ?? []).map((u) => [u.id, u.full_name]));

  return (
    <>
      <PageHeader title="Activity log" subtitle="The last 300 actions by staff" />
      <Card>
        {logs && logs.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>When</th>
                <th className={thClass}>Who</th>
                <th className={thClass}>Action</th>
                <th className={thClass}>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className={`${tdClass} whitespace-nowrap`}>{dateTime(l.created_at)}</td>
                  <td className={tdClass}>{(l.user_id && names.get(l.user_id)) || "Unknown"}</td>
                  <td className={tdClass}>{l.action}</td>
                  <td className={`${tdClass} font-mono text-xs text-slate-600`}>{l.details ? JSON.stringify(l.details) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No activity yet.</Empty>
        )}
      </Card>
    </>
  );
}
