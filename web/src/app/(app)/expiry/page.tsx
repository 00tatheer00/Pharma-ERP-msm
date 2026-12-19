import Link from "next/link";
import { hasRole, requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { day } from "@/lib/format";
import { CAN, EXPIRY_LABELS, type ExpiryStatus } from "@/lib/types";
import { Badge, Card, Empty, Notice, PageHeader, dangerButtonClass, Stat, expiryColor, tableClass, tdClass, thClass, pillClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { ConfirmButton } from "@/components/submit-button";
import { writeOffBatch } from "./actions";

const FILTERS: { key: string; label: string; statuses: ExpiryStatus[] }[] = [
  { key: "all", label: "All alerts", statuses: ["expired", "within_30_days", "within_60_days", "within_90_days"] },
  { key: "expired", label: "Expired", statuses: ["expired"] },
  { key: "30", label: "Within 30 days", statuses: ["within_30_days"] },
  { key: "60", label: "Within 60 days", statuses: ["within_60_days"] },
  { key: "90", label: "Within 90 days", statuses: ["within_90_days"] },
];

export default async function ExpiryPage({ searchParams }: PageProps<"/expiry">) {
  const profile = await requireProfile();
  const canWriteOff = hasRole(profile, CAN.editInventory);
  const { show, msg, error } = await searchParams;
  const filter = FILTERS.find((f) => f.key === show) ?? FILTERS[0];
  const supabase = await createClient();

  const { data: all } = await supabase
    .from("batch_expiry")
    .select("batch_id, medicine_id, medicine_name, strength, batch_no, expiry_date, quantity, days_left, expiry_status")
    .neq("expiry_status", "ok")
    .order("expiry_date");
  const rows = (all ?? []).filter((b) => filter.statuses.includes(b.expiry_status as ExpiryStatus));
  const count = (s: ExpiryStatus) => (all ?? []).filter((b) => b.expiry_status === s).length;

  return (
    <>
      <PageHeader
        title="Expiry alerts"
        subtitle="Batches in stock that are expired or will expire within 90 days. Expired batches cannot be sold."
        actions={<PrintButton />}
      />
      <Notice msg={msg} error={error} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Expired" value={count("expired")} tone="red" />
        <Stat label="Within 30 days" value={count("within_30_days")} tone="orange" />
        <Stat label="Within 60 days" value={count("within_60_days")} tone="pink" />
        <Stat label="Within 90 days" value={count("within_90_days")} tone="blue" />
      </div>
      <div className="no-print mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/expiry?show=${f.key}`}
            className={pillClass(f.key === filter.key)}
          >
            {f.label}
          </Link>
        ))}
      </div>
      <Card>
        {rows.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Medicine</th>
                <th className={thClass}>Batch</th>
                <th className={thClass}>Expiry date</th>
                <th className={thClass}>Days left</th>
                <th className={thClass}>Qty</th>
                <th className={thClass}>Status</th>
                {canWriteOff && <th className={`${thClass} no-print`} />}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.batch_id}>
                  <td className={tdClass}>
                    <Link href={`/medicines/${b.medicine_id}`} className="font-semibold text-violet-700 transition hover:text-fuchsia-600 hover:underline">
                      {b.medicine_name} {b.strength}
                    </Link>
                  </td>
                  <td className={tdClass}>{b.batch_no}</td>
                  <td className={tdClass}>{day(b.expiry_date)}</td>
                  <td className={tdClass}>{b.days_left < 0 ? `${-b.days_left} days ago` : `${b.days_left} days`}</td>
                  <td className={tdClass}>{b.quantity}</td>
                  <td className={tdClass}>
                    <Badge color={expiryColor(b.expiry_status)}>{EXPIRY_LABELS[b.expiry_status as ExpiryStatus]}</Badge>
                  </td>
                  {canWriteOff && (
                    <td className={`${tdClass} no-print text-right`}>
                      {b.expiry_status === "expired" && b.quantity > 0 && (
                        <form action={writeOffBatch}>
                          <input type="hidden" name="batch_id" value={b.batch_id} />
                          <ConfirmButton
                            className={dangerButtonClass}
                            message={`Write off ${b.quantity} of ${b.medicine_name} (batch ${b.batch_no})? Do this after the stock is disposed of or returned.`}
                          >
                            Write off
                          </ConfirmButton>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>Nothing in this list.</Empty>
        )}
      </Card>
    </>
  );
}
