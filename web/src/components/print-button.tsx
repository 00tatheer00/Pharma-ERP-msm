"use client";

import { secondaryButtonClass } from "@/components/ui";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={secondaryButtonClass}>
      {label}
    </button>
  );
}
