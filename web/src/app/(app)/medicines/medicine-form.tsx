import { inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { saveMedicine } from "./actions";

type Medicine = {
  id: number;
  name: string;
  generic_name: string | null;
  strength: string | null;
  dosage_form: string | null;
  category_id: number | null;
  barcode: string | null;
  reorder_level: number;
};

const FORMS = ["Tablet", "Capsule", "Syrup", "Suspension", "Injection", "Drops", "Cream", "Ointment", "Inhaler", "Sachet"];

export function MedicineForm({
  medicine,
  categories,
  disabled = false,
}: {
  medicine?: Medicine;
  categories: { id: number; name: string }[];
  disabled?: boolean;
}) {
  return (
    <form action={saveMedicine} className="grid gap-4 md:grid-cols-3">
      {medicine && <input type="hidden" name="id" value={medicine.id} />}
      <fieldset disabled={disabled} className="contents">
        <div>
          <label className={labelClass}>Brand name</label>
          <input name="name" required defaultValue={medicine?.name ?? ""} placeholder="Panadol" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Generic name</label>
          <input name="generic_name" defaultValue={medicine?.generic_name ?? ""} placeholder="Paracetamol" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Strength</label>
          <input name="strength" defaultValue={medicine?.strength ?? ""} placeholder="500 mg" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Form</label>
          <input name="dosage_form" list="dosage-forms" defaultValue={medicine?.dosage_form ?? ""} placeholder="Tablet" className={inputClass} />
          <datalist id="dosage-forms">
            {FORMS.map((f) => <option key={f} value={f} />)}
          </datalist>
        </div>
        <div>
          <label className={labelClass}>Category</label>
          <select name="category_id" defaultValue={medicine?.category_id ?? 0} className={inputClass}>
            <option value={0}>None</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Barcode</label>
          <input name="barcode" defaultValue={medicine?.barcode ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Reorder level (packs)</label>
          <input name="reorder_level" type="number" min={0} defaultValue={medicine?.reorder_level ?? 10} className={inputClass} />
        </div>
        {!disabled && (
          <div className="flex items-end md:col-span-2">
            <SubmitButton>{medicine ? "Save changes" : "Add medicine"}</SubmitButton>
          </div>
        )}
      </fieldset>
    </form>
  );
}
