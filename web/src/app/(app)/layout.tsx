import { requireProfile } from "@/lib/auth";
import { CAN, ROLE_LABELS, type Role } from "@/lib/types";
import { AppShell, type NavItem } from "@/components/sidebar";
import { signOut } from "@/app/login/actions";
import { InstallButton } from "@/components/pwa";

const NAV: (NavItem & { roles?: Role[] })[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/pos", label: "New sale (POS)", icon: "pos", roles: CAN.sell },
  { href: "/sales", label: "Sales history", icon: "sales" },
  { href: "/medicines", label: "Medicines and stock", icon: "medicines" },
  { href: "/expiry", label: "Expiry alerts", icon: "expiry" },
  { href: "/scan", label: "Shelf scan (AI)", icon: "scan", roles: CAN.scan },
  { href: "/purchases", label: "Purchases", icon: "purchases", roles: CAN.editInventory },
  { href: "/suppliers", label: "Suppliers", icon: "suppliers" },
  { href: "/categories", label: "Categories", icon: "categories" },
  { href: "/prescriptions", label: "Prescriptions", icon: "prescriptions", roles: CAN.sell },
  { href: "/reports", label: "Reports", icon: "reports", roles: CAN.viewReports },
  { href: "/users", label: "Users and roles", icon: "users", roles: CAN.admin },
  { href: "/logs", label: "Activity log", icon: "logs", roles: CAN.admin },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const items = NAV.filter((n) => !n.roles || n.roles.includes(profile.role)).map(({ href, label, icon }) => ({
    href,
    label,
    icon,
  }));
  const initials = (profile.full_name || "S").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  const footer = (
    <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-300 to-blue-300 text-sm font-bold text-slate-900">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{profile.full_name || "Staff"}</p>
          <p className="text-xs text-white/70">{ROLE_LABELS[profile.role]}</p>
        </div>
      </div>
      <InstallButton className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-500 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-400" />
      <form action={signOut} className="mt-2">
        <button className="w-full cursor-pointer rounded-lg bg-white/15 px-3 py-1.5 text-sm font-medium transition hover:bg-rose-500 hover:shadow-md">
          Sign out
        </button>
      </form>
    </div>
  );

  return (
    <AppShell items={items} footer={footer}>
      {children}
    </AppShell>
  );
}
