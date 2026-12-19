import { requireRole, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dateTime } from "@/lib/format";
import { CAN } from "@/lib/types";
import { Badge, Card, Empty, PageHeader, tableClass, tdClass, thClass } from "@/components/ui";
import { Scanner, type BatchOption } from "./scanner";

export default async function ScanPage() {
  const profile = await requireRole(CAN.scan);
  const supabase = await createClient();
  const [{ data: batches }, { data: scans }] = await Promise.all([
    supabase.from("batches").select("id, batch_no, medicines(name, strength)").gt("quantity", 0).order("id", { ascending: false }),
    supabase
      .from("shelf_scans")
      .select("id, shelf_label, scanned_at, scan_results(detected_count, recorded_count, confirmed)")
      .order("scanned_at", { ascending: false })
      .limit(10),
  ]);
  const options: BatchOption[] = (batches ?? []).map((b) => {
    const m = b.medicines as unknown as { name: string; strength: string | null };
    return { id: b.id, label: `${m.name} ${m.strength ?? ""} · batch ${b.batch_no}` };
  });

  return (
    <>
      <PageHeader title="Shelf scan" subtitle="Count packs on a shelf from a photo and read printed expiry dates" />
      <Scanner batches={options} canEditInventory={hasRole(profile, CAN.editInventory)} />
      <Card title="Recent scans" className="mt-8">
        {scans && scans.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Shelf</th>
                <th className={thClass}>Medicines</th>
                <th className={thClass}>Packs seen</th>
                <th className={thClass}>Checked</th>
              </tr>
            </thead>
            <tbody>
              {scans.map((s) => {
                const results = (s.scan_results ?? []) as { detected_count: number; confirmed: boolean }[];
                return (
                  <tr key={s.id}>
                    <td className={tdClass}>{dateTime(s.scanned_at)}</td>
                    <td className={tdClass}>{s.shelf_label}</td>
                    <td className={tdClass}>{results.length}</td>
                    <td className={tdClass}>{results.reduce((a, r) => a + r.detected_count, 0)}</td>
                    <td className={tdClass}>
                      {results.length > 0 && results.every((r) => r.confirmed) ? <Badge color="green">Yes</Badge> : <Badge>No</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>No scans yet.</Empty>
        )}
      </Card>
    </>
  );
}
