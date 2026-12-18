"use client";

import { useState, useTransition } from "react";
import { buttonClass, inputClass, labelClass, secondaryButtonClass } from "@/components/ui";
import { confirmScan, readExpiry, saveDatesToBatch, scanShelf, type OcrResult, type ShelfResult } from "./actions";

/** Shrinks a phone photo before upload (max 1600 px), keeping enough detail for the models. */
async function shrink(file: File, max = 1600): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 2_000_000) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

export type BatchOption = { id: number; label: string };

export function Scanner({ batches, canEditInventory }: { batches: BatchOption[]; canEditInventory: boolean }) {
  const [tab, setTab] = useState<"shelf" | "expiry">("shelf");
  return (
    <div>
      <div className="mb-4 flex gap-2">
        <button type="button" onClick={() => setTab("shelf")} className={tab === "shelf" ? buttonClass : secondaryButtonClass}>
          Count packs on a shelf
        </button>
        <button type="button" onClick={() => setTab("expiry")} className={tab === "expiry" ? buttonClass : secondaryButtonClass}>
          Read expiry date
        </button>
      </div>
      {tab === "shelf" ? <ShelfScan /> : <ExpiryScan batches={batches} canEditInventory={canEditInventory} />}
    </div>
  );
}

function PhotoInput({ onChange }: { onChange: (f: File | null) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <div>
      <label className={labelClass}>Photo</label>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          onChange(f);
          setPreview(f ? URL.createObjectURL(f) : null);
        }}
        className={inputClass}
      />
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Selected photo" className="mt-3 max-h-64 rounded-md border border-slate-200" />
      )}
    </div>
  );
}

function ShelfScan() {
  const [file, setFile] = useState<File | null>(null);
  const [shelf, setShelf] = useState("");
  const [result, setResult] = useState<ShelfResult | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, startTransition] = useTransition();

  function run() {
    if (!file) return;
    setConfirmed(false);
    startTransition(async () => {
      const form = new FormData();
      form.append("photo", await shrink(file));
      form.append("shelf", shelf);
      setResult(await scanShelf(form));
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <PhotoInput onChange={setFile} />
        <div>
          <label className={labelClass}>Shelf name (optional)</label>
          <input value={shelf} onChange={(e) => setShelf(e.target.value)} placeholder="Rack A, shelf 2" className={inputClass} />
        </div>
        <button type="button" disabled={!file || pending} onClick={run} className={buttonClass}>
          {pending ? "Scanning…" : "Scan shelf"}
        </button>
        <p className="text-xs text-slate-500">
          Hold the camera straight, about one metre from the shelf, in good light. Only packs that can be seen are counted.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Result</h2>
        {!result && <p className="text-sm text-slate-500">Scan a shelf to see the packs found.</p>}
        {result?.error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{result.error}</p>}
        {result?.rows && (
          <>
            <p className="mb-3 text-sm">{result.total} packs found.</p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th className="py-2">Medicine</th>
                  <th className="py-2 text-right">On shelf</th>
                  <th className="py-2 text-right">In records</th>
                  <th className="py-2 text-right">Difference</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => {
                  const diff = r.recorded === null ? null : r.detected - r.recorded;
                  return (
                    <tr key={r.label} className="border-b border-slate-100">
                      <td className="py-2">{r.medicineName ?? <span className="text-orange-700">{r.label} (not in catalogue)</span>}</td>
                      <td className="py-2 text-right">{r.detected}</td>
                      <td className="py-2 text-right">{r.recorded ?? "–"}</td>
                      <td className={`py-2 text-right font-medium ${diff ? "text-red-600" : "text-green-700"}`}>
                        {diff === null ? "–" : diff === 0 ? "Matches" : diff > 0 ? `+${diff}` : diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">
              Records count every pack in stock; the camera sees only the front row, so check differences by hand.
            </p>
            {result.scanId && (
              <button
                type="button"
                disabled={confirmed}
                onClick={() => startTransition(async () => {
                  const r = await confirmScan(result.scanId!);
                  if (!r.error) setConfirmed(true);
                })}
                className={`${secondaryButtonClass} mt-4`}
              >
                {confirmed ? "Checked ✓" : "Mark as checked"}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ExpiryScan({ batches, canEditInventory }: { batches: BatchOption[]; canEditInventory: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<OcrResult | null>(null);
  const [mfg, setMfg] = useState("");
  const [exp, setExp] = useState("");
  const [batchId, setBatchId] = useState(0);
  const [saved, setSaved] = useState("");
  const [pending, startTransition] = useTransition();

  function run() {
    if (!file) return;
    setSaved("");
    startTransition(async () => {
      const form = new FormData();
      form.append("photo", await shrink(file));
      const r = await readExpiry(form);
      setResult(r);
      setMfg(r.mfgDate ?? "");
      setExp(r.expiryDate ?? "");
    });
  }

  function save() {
    startTransition(async () => {
      const r = await saveDatesToBatch({ batchId, mfgDate: mfg || null, expiryDate: exp });
      setSaved(r.error ? r.error : "Dates saved to the batch.");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <PhotoInput onChange={setFile} />
        <button type="button" disabled={!file || pending} onClick={run} className={buttonClass}>
          {pending ? "Reading…" : "Read dates"}
        </button>
        <p className="text-xs text-slate-500">Take a close-up of the printed MFG and EXP dates.</p>
      </div>

      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Result</h2>
        {!result && <p className="text-sm text-slate-500">Read a photo to see the dates.</p>}
        {result?.error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{result.error}</p>}
        {result && !result.error && (
          <>
            <p className="rounded-md bg-slate-50 px-3 py-2 font-mono text-xs">{result.text || "(no text found)"}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Mfg date</label>
                <input type="date" value={mfg} onChange={(e) => setMfg(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Expiry date</label>
                <input type="date" value={exp} onChange={(e) => setExp(e.target.value)} className={inputClass} />
              </div>
            </div>
            {!result.expiryDate && <p className="text-sm text-orange-700">No expiry date found. Type it in, or try a clearer photo.</p>}
            {canEditInventory && (
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <label className={labelClass}>Save these dates to batch</label>
                <select value={batchId} onChange={(e) => setBatchId(Number(e.target.value))} className={inputClass}>
                  <option value={0}>Choose…</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
                <button type="button" disabled={pending || !batchId || !exp} onClick={save} className={buttonClass}>Save dates</button>
                {saved && <p className="text-sm">{saved}</p>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
