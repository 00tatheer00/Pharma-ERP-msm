"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/log";
import { pkToday } from "@/lib/format";
import { done, fail } from "@/lib/redirects";
import { CAN } from "@/lib/types";

// Sample data so the system can be shown before real stock is entered.
// Everything goes through the same rules as real work: purchases through
// create_purchase and sales through create_sale. Demo batches start with "DM-",
// demo barcodes with 209 and demo purchase invoices with PI-DEMO-, so
// remove_demo_data() can take them out again without touching real records.

const CATEGORIES = [
  "Analgesics",
  "Antibiotics",
  "Antidiabetics",
  "Cardiovascular",
  "Gastrointestinal",
  "Respiratory",
  "Antihistamines",
  "Vitamins and supplements",
  "Dermatology",
];

const SUPPLIERS = [
  { name: "Al-Shifa Distributors", phone: "0300-5551201", email: "orders@alshifa.example", address: "Bannu Road, Kohat" },
  { name: "Indus Medical Supplies", phone: "0321-5552344", email: "sales@indusmed.example", address: "Saddar, Peshawar" },
  { name: "Crescent Drug Company", phone: "0333-5553677", email: "info@crescentdrug.example", address: "Blue Area, Islamabad" },
  { name: "MediLink Traders", phone: "0345-5554090", email: "medilink@example.com", address: "Hayatabad, Peshawar" },
  { name: "Frontier Pharma House", phone: "0312-5555812", email: "fph@example.com", address: "Main Bazaar, Kohat" },
];

// [name, generic, strength, form, category, reorder level, unit cost, unit price]
type Med = [string, string, string, string, string, number, number, number];
const MEDICINES: Med[] = [
  ["Panadol", "Paracetamol", "500 mg", "Tablet", "Analgesics", 100, 1.6, 2.0],
  ["Brufen", "Ibuprofen", "400 mg", "Tablet", "Analgesics", 60, 4.5, 5.6],
  ["Ponstan", "Mefenamic acid", "500 mg", "Tablet", "Analgesics", 40, 5.2, 6.5],
  ["Disprin", "Aspirin", "300 mg", "Tablet", "Analgesics", 50, 1.0, 1.3],
  ["Calpol", "Paracetamol", "120 mg/5 ml", "Syrup", "Analgesics", 10, 85, 105],
  ["Augmentin", "Amoxicillin + Clavulanic acid", "625 mg", "Tablet", "Antibiotics", 30, 38, 46],
  ["Amoxil", "Amoxicillin", "500 mg", "Capsule", "Antibiotics", 40, 12, 15],
  ["Flagyl", "Metronidazole", "400 mg", "Tablet", "Antibiotics", 50, 2.8, 3.5],
  ["Ciproxin", "Ciprofloxacin", "500 mg", "Tablet", "Antibiotics", 30, 24, 30],
  ["Azomax", "Azithromycin", "500 mg", "Tablet", "Antibiotics", 10, 55, 68],
  ["Glucophage", "Metformin", "500 mg", "Tablet", "Antidiabetics", 80, 3.2, 4.0],
  ["Amaryl", "Glimepiride", "2 mg", "Tablet", "Antidiabetics", 20, 12, 15],
  ["Concor", "Bisoprolol", "5 mg", "Tablet", "Cardiovascular", 30, 13, 16],
  ["Norvasc", "Amlodipine", "5 mg", "Tablet", "Cardiovascular", 30, 18, 22],
  ["Lipiget", "Atorvastatin", "10 mg", "Tablet", "Cardiovascular", 30, 14, 18],
  ["Risek", "Omeprazole", "20 mg", "Capsule", "Gastrointestinal", 40, 16, 20],
  ["Motilium", "Domperidone", "10 mg", "Tablet", "Gastrointestinal", 40, 4.4, 5.5],
  ["ORS", "Oral rehydration salts", "20.5 g", "Sachet", "Gastrointestinal", 25, 18, 22],
  ["Gaviscon", "Sodium alginate + Antacid", "120 ml", "Syrup", "Gastrointestinal", 5, 180, 220],
  ["Ventolin", "Salbutamol", "100 mcg", "Inhaler", "Respiratory", 5, 380, 450],
  ["Hydryllin", "Aminophylline + Diphenhydramine", "120 ml", "Syrup", "Respiratory", 10, 95, 115],
  ["Softin", "Loratadine", "10 mg", "Tablet", "Antihistamines", 30, 9, 11],
  ["Zyrtec", "Cetirizine", "10 mg", "Tablet", "Antihistamines", 30, 14, 17],
  ["Avil", "Pheniramine", "25 mg", "Tablet", "Antihistamines", 40, 1.6, 2.0],
  ["Surbex-Z", "Multivitamin + Zinc", "1 tab", "Tablet", "Vitamins and supplements", 30, 12, 15],
  ["Caltrate", "Calcium + Vitamin D3", "600 mg", "Tablet", "Vitamins and supplements", 30, 14, 18],
  ["Neurobion", "Vitamins B1, B6, B12", "1 tab", "Tablet", "Vitamins and supplements", 40, 9, 11],
  ["Polyfax", "Polymyxin B + Bacitracin", "20 g", "Ointment", "Dermatology", 5, 160, 195],
  ["Betnovate", "Betamethasone", "0.1%", "Cream", "Dermatology", 5, 95, 115],
];

// Special stock situations, so every alert and report has something to show.
// [medicine, days until expiry (negative = already expired), quantity]
const SPECIAL: [string, number, number][] = [
  ["Disprin", -20, 45],
  ["Amoxil", -5, 30],
  ["Flagyl", 12, 80],
  ["Calpol", 21, 8],
  ["Motilium", 27, 60],
  ["Softin", 45, 90],
  ["Ponstan", 52, 70],
  ["Hydryllin", 75, 12],
  ["Neurobion", 84, 100],
];
// Medicines kept below their reorder level (only this much stock).
const LOW: Record<string, number> = { Ventolin: 4, Azomax: 6, Gaviscon: 3, Amaryl: 8, Polyfax: 2 };

const CUSTOMERS = [
  ["Ahmed Khan", "0301-5550101"],
  ["Fatima Bibi", "0333-5550202"],
  ["Usman Ali", "0345-5550303"],
  ["Ayesha Noor", "0312-5550404"],
  ["Bilal Ahmad", "0300-5550505"],
  ["Sana Gul", "0321-5550606"],
];
const PRESCRIPTIONS = [
  ["Dr. Sadia Afridi", "Fever and sore throat, 5 days"],
  ["Dr. Kamran Khattak", "Type 2 diabetes, monthly refill"],
  ["Dr. Naila Yousaf", "Seasonal allergy"],
];

function addDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Small fixed random generator, so every run produces the same data.
function random(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

export async function loadDemoData() {
  await requireRole(CAN.admin);
  const supabase = await createClient();
  const today = pkToday();
  const rnd = random(42);

  const { data: already } = await supabase.from("batches").select("id").like("batch_no", "DM-%").limit(1);
  if (already && already.length > 0) fail("/dashboard", "Demo data is already loaded.");

  // Categories (skip names that exist).
  {
    const { error } = await supabase
      .from("categories")
      .upsert(CATEGORIES.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });
    if (error) fail("/dashboard", "Categories: " + error.message);
  }
  const { data: cats } = await supabase.from("categories").select("id, name");
  const catId = new Map((cats ?? []).map((c) => [c.name, c.id]));

  // Suppliers (skip names that exist).
  const { data: oldSuppliers } = await supabase.from("suppliers").select("id, name");
  const haveSupplier = new Set((oldSuppliers ?? []).map((s) => s.name));
  const newSuppliers = SUPPLIERS.filter((s) => !haveSupplier.has(s.name));
  if (newSuppliers.length > 0) {
    const { error } = await supabase.from("suppliers").insert(newSuppliers);
    if (error) fail("/dashboard", "Suppliers: " + error.message);
  }
  const { data: sups } = await supabase.from("suppliers").select("id, name");
  const supplierIds = SUPPLIERS.map((s) => (sups ?? []).find((x) => x.name === s.name)?.id);
  if (supplierIds.some((id) => !id)) fail("/dashboard", "Suppliers could not be saved. Check that you are signed in as an admin.");

  // Medicines (skip ones that exist with the same name, strength and form).
  const { data: oldMeds } = await supabase.from("medicines").select("id, name, strength, dosage_form");
  const key = (n: string, s: string | null, f: string | null) => `${n}|${s ?? ""}|${f ?? ""}`.toLowerCase();
  const haveMed = new Set((oldMeds ?? []).map((m) => key(m.name, m.strength, m.dosage_form)));
  const newMeds = MEDICINES.filter((m) => !haveMed.has(key(m[0], m[2], m[3]))).map((m) => ({
    name: m[0],
    generic_name: m[1],
    strength: m[2],
    dosage_form: m[3],
    category_id: catId.get(m[4]) ?? null,
    barcode: "209" + String(1000000000 + MEDICINES.indexOf(m) * 7919).padStart(10, "0"),
    reorder_level: m[5],
  }));
  if (newMeds.length > 0) {
    const { error } = await supabase.from("medicines").insert(newMeds);
    if (error) fail("/dashboard", "Medicines: " + error.message);
  }
  const { data: meds } = await supabase.from("medicines").select("id, name, strength, dosage_form");
  const medId = new Map(
    MEDICINES.map((m) => [m[0], (meds ?? []).find((x) => key(x.name, x.strength, x.dosage_form) === key(m[0], m[2], m[3]))?.id]),
  );
  if ([...medId.values()].some((id) => !id)) fail("/dashboard", "Medicines could not be saved. Check that you are signed in as an admin.");

  // Purchases: one invoice per supplier, medicines shared out between them.
  const perSupplier: Record<string, unknown>[][] = SUPPLIERS.map(() => []);
  const expiredBatches: Record<string, unknown>[] = [];
  MEDICINES.forEach((m, i) => {
    const [name, , , form, , reorder, cost, price] = m;
    const bulk = form === "Tablet" || form === "Capsule";
    const special = SPECIAL.find((s) => s[0] === name);
    const quantity = LOW[name] ?? (bulk ? 150 + Math.round(rnd() * 450) : 15 + Math.round(rnd() * 30));
    const months = 10 + Math.round(rnd() * 20);
    const expiry = addDays(today, months * 30);
    perSupplier[i % SUPPLIERS.length].push({
      medicine_id: medId.get(name),
      batch_no: `DM-${name.slice(0, 3).toUpperCase()}${String(i + 1).padStart(2, "0")}A`,
      mfg_date: addDays(expiry, -730),
      expiry_date: expiry,
      quantity: Math.max(quantity, LOW[name] ? 1 : reorder + 10),
      unit_cost: cost,
      sale_price: price,
    });
    if (special && special[1] < 0) {
      // Already expired: purchases refuse expired stock, so this batch is
      // added as stock that was bought earlier and has expired since.
      const exp = addDays(today, special[1]);
      expiredBatches.push({
        medicine_id: medId.get(name),
        supplier_id: supplierIds[(i + 2) % SUPPLIERS.length],
        batch_no: `DM-${name.slice(0, 3).toUpperCase()}${String(i + 1).padStart(2, "0")}B`,
        mfg_date: addDays(exp, -730),
        expiry_date: exp,
        quantity: special[2],
        purchase_price: cost,
        sale_price: price,
      });
    } else if (special) {
      const exp = addDays(today, special[1]);
      perSupplier[(i + 2) % SUPPLIERS.length].push({
        medicine_id: medId.get(name),
        batch_no: `DM-${name.slice(0, 3).toUpperCase()}${String(i + 1).padStart(2, "0")}B`,
        mfg_date: addDays(exp, -730),
        expiry_date: exp,
        quantity: special[2],
        unit_cost: cost,
        sale_price: price,
      });
    }
  });
  // Optional history tools (migration 0005). Without them, everything is dated today.
  let canBackdate = true;
  const backdate = async (fn: string, args: Record<string, unknown>) => {
    if (!canBackdate) return;
    const { error } = await supabase.rpc(fn, args);
    if (error) canBackdate = false;
  };

  // Purchases, all at once (one invoice per supplier).
  const purchases = await Promise.all(
    perSupplier.map(async (items, i) => {
      if (items.length === 0) return null;
      const { data, error } = await supabase.rpc("create_purchase", {
        p_supplier_id: supplierIds[i],
        p_items: items,
        p_invoice_no: `PI-DEMO-${String(i + 1).padStart(3, "0")}`,
      });
      return { i, id: data as number | null, error };
    }),
  );
  const badPurchase = purchases.find((p) => p?.error);
  if (badPurchase?.error) fail("/dashboard", "Purchase: " + badPurchase.error.message);
  const firstPurchase = purchases.find((p) => p?.id);
  if (firstPurchase) {
    // Tells us whether the history tools of migration 0005 are installed.
    await backdate("demo_backdate_purchase", { p_purchase_id: firstPurchase.id, p_days: 20 - firstPurchase.i * 3 });
    await Promise.all(
      purchases
        .filter((p) => p && p !== firstPurchase)
        .map((p) => backdate("demo_backdate_purchase", { p_purchase_id: p!.id, p_days: 20 - p!.i * 3 })),
    );
  }
  if (expiredBatches.length > 0) {
    const { error } = await supabase.from("batches").insert(expiredBatches);
    if (error) fail("/dashboard", "Expired batches: " + error.message);
  }

  // Sales, from batches that can be sold.
  const { data: batches } = await supabase
    .from("batches")
    .select("id, medicine_id, quantity, sale_price, expiry_date")
    .like("batch_no", "DM-%")
    .gte("expiry_date", today)
    .gt("quantity", 0);
  const stock = new Map((batches ?? []).map((b) => [b.id, b.quantity]));
  const lowIds = new Set(Object.keys(LOW).map((n) => medId.get(n)));
  const sellable = (batches ?? []).filter((b) => !lowIds.has(b.medicine_id));
  if (sellable.length === 0) fail("/dashboard", "Demo stock was not saved, so no sales could be made. Please try again.");

  // 14 sales today, and 4 to 8 a day for the 6 days before (when 0005 is installed).
  const plan: number[] = Array(14).fill(0);
  for (let d = 1; d <= 6; d++) for (let k = 0, n = 4 + Math.floor(rnd() * 5); k < n; k++) plan.push(d);

  // Work out every bill first (stock is tracked here), then send them in small groups.
  type Bill = { daysAgo: number; args: Record<string, unknown> };
  const bills: Bill[] = [];
  for (let s = 0; s < plan.length; s++) {
    if (plan[s] > 0 && !canBackdate) continue; // no history tools: only today's sales
    const lines = new Map<number, { quantity: number; price: number }>();
    const count = 1 + Math.floor(rnd() * 4);
    for (let k = 0; k < count; k++) {
      const b = sellable[Math.floor(rnd() * sellable.length)];
      const left = stock.get(b.id) ?? 0;
      const want = Number(b.sale_price) >= 50 ? 1 : 2 + Math.floor(rnd() * 18);
      const qty = Math.min(want, left - (lines.get(b.id)?.quantity ?? 0));
      if (qty > 0) lines.set(b.id, { quantity: (lines.get(b.id)?.quantity ?? 0) + qty, price: Number(b.sale_price) });
    }
    if (lines.size === 0) continue;
    for (const [id, l] of lines) stock.set(id, (stock.get(id) ?? 0) - l.quantity);
    const subtotal = [...lines.values()].reduce((sum, l) => sum + l.quantity * l.price, 0);
    const customer = s % 2 === 0 ? CUSTOMERS[(s / 2) % CUSTOMERS.length] : null;
    const rx = s % 5 === 0 ? PRESCRIPTIONS[(s / 5) % PRESCRIPTIONS.length] : null;
    const discount = subtotal > 300 && s % 3 === 0 ? Math.round(subtotal * 0.05) : 0;
    bills.push({
      daysAgo: plan[s],
      args: {
        // Same batch order in every bill, so bills sent together never wait on each other.
        p_items: [...lines].sort((a, b) => a[0] - b[0]).map(([batch_id, l]) => ({ batch_id, quantity: l.quantity })),
        p_customer_name: customer?.[0] ?? null,
        p_customer_phone: customer?.[1] ?? null,
        p_discount: discount,
        p_doctor_name: rx?.[0] ?? null,
        p_prescription_notes: rx?.[1] ?? null,
      },
    });
  }

  let sales = 0;
  for (let g = 0; g < bills.length; g += 6) {
    const results = await Promise.all(
      bills.slice(g, g + 6).map(async (bill) => {
        const { data: saleId, error } = await supabase.rpc("create_sale", bill.args);
        if (error) return error.message;
        if (bill.daysAgo > 0) await backdate("demo_backdate_sale", { p_sale_id: saleId, p_days: bill.daysAgo });
        return null;
      }),
    );
    const problem = results.find((r) => r);
    if (problem) fail("/dashboard", `Sale: ${problem} (${sales} sales were saved; remove demo data and load it again).`);
    sales += results.length;
  }

  await logActivity("demo.load", { medicines: MEDICINES.length, suppliers: SUPPLIERS.length, sales });
  revalidatePath("/", "layout");
  done("/dashboard", `Demo data loaded: ${MEDICINES.length} medicines, ${SUPPLIERS.length} suppliers, ${sales} sales.`);
}

export async function removeDemoData() {
  await requireRole(CAN.admin);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("remove_demo_data");
  if (error) {
    const missing = /remove_demo_data/.test(error.message) && /(find|exist)/i.test(error.message);
    fail("/dashboard", missing ? "Run supabase/migrations/0005_returns_and_demo_tools.sql first." : error.message);
  }
  const r = data as { sales: number; medicines: number };
  revalidatePath("/", "layout");
  done("/dashboard", `Demo data removed: ${r.medicines} medicines and ${r.sales} sales.`);
}
