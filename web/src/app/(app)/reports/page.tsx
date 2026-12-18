import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { day, money } from "@/lib/format";
import { CAN, EXPIRY_LABELS, type ExpiryStatus } from "@/lib/types";
import { Card, Empty, PageHeader, Stat, inputClass, secondaryButtonClass, tableClass, tdClass, thClass } from "@/components/ui";
import { PdfButton, type ReportTable } from "./pdf-button";

const TABS = [
  { key: "stock", label: "Stock" },
  { key: "reorder", label: "Low stock / reorder" },
  { key: "expiry", label: "Expiry" },
  { key: "sales", label: "Sales" },
];

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  await requireRole(CAN.viewReports);
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.type)?.key ?? "stock";
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + "01";
  const from = typeof sp.from === "string" && sp.from ? sp.from : monthStart;
  const to = typeof sp.to === "string" && sp.to ? sp.to : today;
  const supabase = await createClient();

  let report: ReportTable;
  let stats: { label: string; value: string }[] = [];

  if (tab === "stock" || tab === "reorder") {
    const [{ data: stock }, { data: meds }, { data: batches }] = await Promise.all([
      supabase.from("medicine_stock").select("medicine_id, name, strength, usable_quantity, reorder_level, low_stock").order("name"),
      supabase.from("medicines").select("id, generic_name, categories(name)"),
      supabase.from("batches").select("medicine_id, quantity, purchase_price, sale_price, expiry_date").gte("expiry_date", today),
    ]);
    const info = new Map((meds ?? []).map((m) => [m.id, m]));
    const value = new Map<number, { cost: number; retail: number }>();
    for (const b of batches ?? []) {
      const v = value.get(b.medicine_id) ?? { cost: 0, retail: 0 };
      v.cost += b.quantity * Number(b.purchase_price);
      v.retail += b.quantity * Number(b.sale_price);
      value.set(b.medicine_id, v);
    }
    const rows = (stock ?? []).filter((s) => tab === "stock" || s.low_stock);
    report = {
      title: tab === "stock" ? "Stock report" : "Low stock and reorder report",
      subtitle: `Usable (not expired) stock as of ${day(today)}`,
      head: tab === "stock"
        ? ["Medicine", "Generic", "Category", "Usable qty", "Reorder at", "Cost value", "Retail value"]
        : ["Medicine", "Generic", "Usable qty", "Reorder at", "Suggested order"],
      body: rows.map((s) => {
        const m = info.get(s.medicine_id);
        const cat = m?.categories as unknown as { name: string } | null;
        const name = `${s.name} ${s.strength ?? ""}`.trim();
        if (tab === "reorder") {
          return [name, m?.generic_name ?? "", s.usable_quantity, s.reorder_level, Math.max(s.reorder_level * 2 - s.usable_quantity, 0)];
        }
        const v = value.get(s.medicine_id) ?? { cost: 0, retail: 0 };
        return [name, m?.generic_name ?? "", cat?.name ?? "", s.usable_quantity, s.reorder_level, money(v.cost), money(v.retail)];
      }),
    };
    const totalCost = [...value.values()].reduce((a, v) => a + v.cost, 0);
    const totalRetail = [...value.values()].reduce((a, v) => a + v.retail, 0);
    stats = tab === "stock"
      ? [
          { label: "Medicines", value: String(rows.length) },
          { label: "Stock value (cost)", value: money(totalCost) },
          { label: "Stock value (retail)", value: money(totalRetail) },
        ]
      : [{ label: "Medicines to reorder", value: String(rows.length) }];
  } else if (tab === "expiry") {
    const { data } = await supabase
      .from("batch_expiry")
      .select("medicine_name, strength, batch_no, expiry_date, quantity, days_left, expiry_status")
      .neq("expiry_status", "ok")
      .order("expiry_date");
    report = {
      title: "Expiry report",
      subtitle: `Expired and near-expiry batches in stock, ${day(today)}`,
      head: ["Medicine", "Batch", "Expiry", "Days left", "Qty", "Status"],
      body: (data ?? []).map((b) => [
        `${b.medicine_name} ${b.strength ?? ""}`.trim(), b.batch_no, day(b.expiry_date), b.days_left, b.quantity,
        EXPIRY_LABELS[b.expiry_status as ExpiryStatus],
      ]),
    };
    stats = [
      { label: "Expired batches", value: String((data ?? []).filter((b) => b.expiry_status === "expired").length) },
      { label: "Expiring within 90 days", value: String((data ?? []).filter((b) => b.expiry_status !== "expired").length) },
    ];
  } else {
    const { data } = await supabase
      .from("sale_totals")
      .select("invoice_no, sold_at, customer_name, items, subtotal, discount, total")
      .gte("sold_at", from)
      .lte("sold_at", to + "T23:59:59")
      .order("sold_at");
    const total = (data ?? []).reduce((a, s) => a + Number(s.total), 0);
    report = {
      title: "Sales report",
      subtitle: `${day(from)} to ${day(to)}`,
      head: ["Invoice", "Date", "Customer", "Packs", "Subtotal", "Discount", "Total"],
      body: (data ?? []).map((s) => [
        s.invoice_no, day(s.sold_at), s.customer_name ?? "Walk-in", s.items, money(s.subtotal), money(s.discount), money(s.total),
      ]),
    };
    stats = [
      { label: "Bills", value: String(data?.length ?? 0) },
      { label: "Total sales", value: money(total) },
      { label: "Average bill", value: money(data?.length ? total / data.length : 0) },
    ];
  }

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={report.subtitle}
        actions={<PdfButton report={report} fileName={`${tab}-report-${today}.pdf`} />}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/reports?type=${t.key}`}
            className={`rounded-full border px-3 py-1 text-sm ${
              t.key === tab ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {tab === "sales" && (
        <form className="mb-4 flex flex-wrap items-end gap-2">
          <input type="hidden" name="type" value="sales" />
          <label className="text-sm">From <input type="date" name="from" defaultValue={from} className={inputClass} /></label>
          <label className="text-sm">To <input type="date" name="to" defaultValue={to} className={inputClass} /></label>
          <button className={secondaryButtonClass}>Show</button>
        </form>
      )}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((s) => <Stat key={s.label} label={s.label} value={s.value} />)}
      </div>
      <Card title={report.title}>
        {report.body.length > 0 ? (
          <table className={tableClass}>
            <thead>
              <tr>{report.head.map((h) => <th key={h} className={thClass}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {report.body.map((row, i) => (
                <tr key={i}>{row.map((c, j) => <td key={j} className={tdClass}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>Nothing to show.</Empty>
        )}
      </Card>
    </>
  );
}
