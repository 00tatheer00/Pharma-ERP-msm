"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/log";
import { CAN } from "@/lib/types";

const AI_URL = process.env.AI_SERVICE_URL ?? "http://localhost:8000";

export type ShelfRow = {
  label: string;
  medicineId: number | null;
  medicineName: string | null;
  detected: number;
  recorded: number | null;
};

export type ShelfResult = { error?: string; scanId?: number; rows?: ShelfRow[]; total?: number };
export type OcrResult = { error?: string; text?: string; mfgDate?: string | null; expiryDate?: string | null };

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

async function callAi(path: string, file: File) {
  const body = new FormData();
  body.append("file", file, file.name || "photo.jpg");
  try {
    const headers: Record<string, string> = {};
    if (process.env.AI_SERVICE_KEY) headers["X-API-Key"] = process.env.AI_SERVICE_KEY;
    const res = await fetch(`${AI_URL}${path}`, { method: "POST", body, headers, cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: json.detail ?? `Scanning service error (${res.status})` };
    return { data: json };
  } catch {
    return { error: `The scanning service is not running at ${AI_URL}. Start it from the ai-service folder.` };
  }
}

export async function scanShelf(form: FormData): Promise<ShelfResult> {
  const profile = await requireRole(CAN.scan);
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a shelf photo first." };
  const shelfLabel = String(form.get("shelf") ?? "").trim() || null;

  const ai = await callAi("/detect", file);
  if (ai.error) return { error: ai.error };
  const counts = (ai.data.counts ?? {}) as Record<string, number>;

  const supabase = await createClient();
  const [{ data: medicines }, { data: stock }] = await Promise.all([
    supabase.from("medicines").select("id, name, strength"),
    supabase.from("medicine_stock").select("medicine_id, usable_quantity"),
  ]);
  const stockById = new Map((stock ?? []).map((s) => [s.medicine_id, Number(s.usable_quantity)]));
  const byKey = new Map<string, { id: number; label: string }>();
  for (const m of medicines ?? []) {
    const label = `${m.name} ${m.strength ?? ""}`.trim();
    byKey.set(normalize(m.name), { id: m.id, label });
    byKey.set(normalize(label), { id: m.id, label });
  }

  const rows: ShelfRow[] = Object.entries(counts).map(([label, detected]) => {
    const match = byKey.get(normalize(label));
    return {
      label,
      medicineId: match?.id ?? null,
      medicineName: match?.label ?? null,
      detected,
      recorded: match ? (stockById.get(match.id) ?? 0) : null,
    };
  });

  // Keep the photo in Supabase Storage and the result in the database.
  const path = `shelf/${Date.now()}-${(file.name || "photo.jpg").replace(/[^\w.-]/g, "_")}`;
  const upload = await supabase.storage.from("scans").upload(path, file, { contentType: file.type || "image/jpeg" });
  if (upload.error) return { error: `Could not save the photo: ${upload.error.message}`, rows };
  const { data: scan, error } = await supabase
    .from("shelf_scans")
    .insert({ image_path: path, shelf_label: shelfLabel, scanned_by: profile.id })
    .select("id")
    .single();
  if (error || !scan) return { error: error?.message ?? "Could not save the scan.", rows };

  const matched = rows.filter((r) => r.medicineId !== null);
  if (matched.length > 0) {
    await supabase.from("scan_results").insert(
      matched.map((r) => ({
        scan_id: scan.id,
        medicine_id: r.medicineId,
        detected_count: r.detected,
        recorded_count: r.recorded ?? 0,
      })),
    );
  }
  await logActivity("scan.shelf", { scan_id: scan.id, total: ai.data.total });
  revalidatePath("/scan");
  return { scanId: scan.id, rows, total: Number(ai.data.total ?? 0) };
}

export async function readExpiry(form: FormData): Promise<OcrResult> {
  await requireRole(CAN.scan);
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a close-up photo of the date first." };
  const ai = await callAi("/ocr/expiry", file);
  if (ai.error) return { error: ai.error };
  return { text: ai.data.text, mfgDate: ai.data.mfg_date, expiryDate: ai.data.expiry_date };
}

export async function saveDatesToBatch(input: {
  batchId: number;
  mfgDate: string | null;
  expiryDate: string;
}): Promise<{ error?: string; ok?: boolean }> {
  await requireRole(CAN.editInventory);
  if (!input.batchId) return { error: "Choose the batch." };
  if (!input.expiryDate) return { error: "There is no expiry date to save." };
  const supabase = await createClient();
  const patch: { expiry_date: string; mfg_date?: string } = { expiry_date: input.expiryDate };
  if (input.mfgDate) patch.mfg_date = input.mfgDate;
  const { error } = await supabase.from("batches").update(patch).eq("id", input.batchId);
  if (error) return { error: error.message };
  await logActivity("batch.ocr_dates", { batch_id: input.batchId, ...patch });
  revalidatePath("/expiry");
  return { ok: true };
}

export async function confirmScan(scanId: number): Promise<{ error?: string }> {
  await requireRole(CAN.scan);
  const supabase = await createClient();
  const { error } = await supabase.from("scan_results").update({ confirmed: true }).eq("scan_id", scanId);
  if (error) return { error: error.message };
  await logActivity("scan.confirm", { scan_id: scanId });
  revalidatePath("/scan");
  return {};
}
