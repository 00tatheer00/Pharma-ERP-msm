export type Role = "admin" | "pharmacist" | "inventory_manager" | "cashier";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin / Owner",
  pharmacist: "Pharmacist",
  inventory_manager: "Inventory Manager",
  cashier: "Cashier",
};

export const ROLES = Object.keys(ROLE_LABELS) as Role[];

/** Who may change what. The database enforces the same rules (RLS). */
export const CAN = {
  editInventory: ["admin", "inventory_manager"] as Role[],
  sell: ["admin", "pharmacist", "cashier"] as Role[],
  scan: ["admin", "inventory_manager", "pharmacist"] as Role[],
  viewReports: ["admin", "pharmacist", "inventory_manager"] as Role[],
  returns: ["admin", "pharmacist"] as Role[],
  admin: ["admin"] as Role[],
};

export type Profile = {
  id: string;
  full_name: string;
  role: Role;
  /** Set when the profile could not be read; the app then treats the user as Cashier. */
  problem?: string;
};

export type ExpiryStatus =
  | "expired"
  | "within_30_days"
  | "within_60_days"
  | "within_90_days"
  | "ok";

export const EXPIRY_LABELS: Record<ExpiryStatus, string> = {
  expired: "Expired",
  within_30_days: "Within 30 days",
  within_60_days: "Within 60 days",
  within_90_days: "Within 90 days",
  ok: "OK",
};
