import { requireProfile } from "@/lib/auth";
import { CAN, ROLE_LABELS, type Role } from "@/lib/types";
import { Sidebar, type NavItem } from "@/components/sidebar";
import { signOut } from "@/app/login/actions";

const NAV: (NavItem & { roles?: Role[] })[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/pos", label: "New sale (POS)", roles: CAN.sell },
  { href: "/sales", label: "Sales history" },
  { href: "/medicines", label: "Medicines and stock" },
  { href: "/expiry", label: "Expiry alerts" },
  { href: "/scan", label: "Shelf scan (AI)", roles: CAN.scan },
  { href: "/purchases", label: "Purchases", roles: CAN.editInventory },
  { href: "/suppliers", label: "Suppliers" },
  { href: "/categories", label: "Categories" },
  { href: "/prescriptions", label: "Prescriptions", roles: CAN.sell },
  { href: "/reports", label: "Reports", roles: CAN.viewReports },
  { href: "/users", label: "Users and roles", roles: CAN.admin },
  { href: "/logs", label: "Activity log", roles: CAN.admin },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const items = NAV.filter((n) => !n.roles || n.roles.includes(profile.role)).map(({ href, label }) => ({ href, label }));

  return (
    <div className="flex min-h-screen flex-1">
      <aside className="no-print flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4">
        <div className="mb-6 px-3">
          <p className="text-lg font-semibold text-blue-700">Smart Pharmacy</p>
          <p className="text-xs text-slate-500">Management System</p>
        </div>
        <Sidebar items={items} />
        <div className="mt-auto border-t border-slate-200 px-3 pt-4">
          <p className="truncate text-sm font-medium">{profile.full_name || "Staff"}</p>
          <p className="text-xs text-slate-500">{ROLE_LABELS[profile.role]}</p>
          <form action={signOut} className="mt-3">
            <button className="text-sm text-slate-600 hover:text-red-600">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-x-auto p-8">{children}</main>
    </div>
  );
}
