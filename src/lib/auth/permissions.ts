import type { Role } from "@/generated/prisma/enums";

export type Area = "dashboard" | "staff" | "roleChanges" | "account";

const ACCESS: Record<Area, readonly Role[]> = {
  dashboard: ["Admin", "Receptionist", "Trainer", "Member"],
  staff: ["Admin"],
  roleChanges: ["Admin"],
  account: ["Admin", "Receptionist", "Trainer", "Member"],
};

export function canAccess(role: Role, area: Area): boolean {
  return ACCESS[area].includes(role);
}

export type MenuItem = { href: string; label: string; area: Area; group: string; icon: string };

const MENU: MenuItem[] = [
  { href: "/", label: "Dashboard", area: "dashboard", group: "Overview", icon: "grid" },
  { href: "/staff", label: "Staff and roles", area: "staff", group: "Management", icon: "shield" },
  { href: "/role-changes", label: "Role changes", area: "roleChanges", group: "Management", icon: "list" },
  { href: "/account", label: "My account", area: "account", group: "Account", icon: "user" },
];

/** The sidebar shows only what the role may open. */
export function menuFor(role: Role): MenuItem[] {
  return MENU.filter((item) => canAccess(role, item.area));
}
