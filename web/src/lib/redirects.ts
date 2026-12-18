import { redirect } from "next/navigation";

/** Back to a page with a green message. */
export function done(path: string, message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(message)}`);
}

/** Back to a page with a red message. */
export function fail(path: string, message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
}

/** Makes database errors readable. */
export function dbMessage(error: { message: string; code?: string }) {
  if (error.code === "23505") return "This already exists.";
  if (error.code === "23503") return "It is still used by other records, so it cannot be removed.";
  if (error.code === "42501" || /row-level security/i.test(error.message))
    return "Your role is not allowed to do this.";
  return error.message;
}
