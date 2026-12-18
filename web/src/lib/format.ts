export function money(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return "Rs. " + n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** The pharmacy works in Pakistan time, whatever time zone the server runs in. */
export const TIME_ZONE = "Asia/Karachi";

/** Today's date in Pakistan as YYYY-MM-DD. */
export function pkToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

/** Start and end of a Pakistan day (YYYY-MM-DD), for filtering timestamps. */
export function pkDayStart(date: string) {
  return `${date}T00:00:00+05:00`;
}
export function pkDayEnd(date: string) {
  return `${date}T23:59:59.999+05:00`;
}

export function day(value: string | null | undefined) {
  if (!value) return "";
  // A plain date (2027-01-31) has no time zone: show it as written.
  if (value.length === 10) {
    return new Date(value + "T00:00:00Z").toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  });
}

export function dateTime(value: string | null | undefined) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  });
}

/** Text from a form field, trimmed; empty becomes null. */
export function field(form: FormData, name: string): string | null {
  const v = form.get(name);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export function numberField(form: FormData, name: string): number | null {
  const v = field(form, name);
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** A YYYY-MM-DD value from the URL, or null if it is missing or malformed. */
export function dateParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}
