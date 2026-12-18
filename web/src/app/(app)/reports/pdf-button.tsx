"use client";

import { secondaryButtonClass } from "@/components/ui";

export type ReportTable = { title: string; subtitle: string; head: string[]; body: (string | number)[][] };

export function PdfButton({ report, fileName }: { report: ReportTable; fileName: string }) {
  async function download() {
    const { jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Smart Pharmacy", 14, 16);
    doc.setFontSize(12);
    doc.text(report.title, 14, 24);
    doc.setFontSize(9);
    doc.text(report.subtitle, 14, 30);
    autoTable(doc, {
      startY: 35,
      head: [report.head],
      body: report.body.map((r) => r.map(String)),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
    });
    doc.save(fileName);
  }
  return (
    <button type="button" onClick={download} className={secondaryButtonClass}>
      Download PDF
    </button>
  );
}
