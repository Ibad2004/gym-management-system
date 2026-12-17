import type { Role } from "@/generated/prisma/enums";

export type Area = "dashboard" | "staff" | "roleChanges" | "account" | "plans" | "members" | "reversals";

const ACCESS: Record<Area, readonly Role[]> = {
  dashboard: ["Admin", "Receptionist", "Trainer", "Member"],
  staff: ["Admin"],
  roleChanges: ["Admin"],
  account: ["Admin", "Receptionist", "Trainer", "Member"],
  plans: ["Admin"],
  members: ["Admin", "Receptionist"],
  // Correcting a payment with a reversing entry.
  reversals: ["Admin"],
};

export function canAccess(role: Role, area: Area): boolean {
  return ACCESS[area].includes(role);
}

export type MenuItem = { href: string; label: string; area: Area; group: string; icon: string };

const ITEM = {
  members: { href: "/members", label: "Members", area: "members", group: "Front desk", icon: "users" },
  register: { href: "/members/new", label: "Register member", area: "members", group: "Front desk", icon: "userPlus" },
  renew: { href: "/renew", label: "Renew and pay", area: "members", group: "Front desk", icon: "refresh" },
  plans: { href: "/plans", label: "Plans", area: "plans", group: "Management", icon: "tag" },
  staff: { href: "/staff", label: "Staff and roles", area: "staff", group: "Management", icon: "shield" },
  roleChanges: { href: "/role-changes", label: "Role changes", area: "roleChanges", group: "Management", icon: "list" },
  dashboard: { href: "/", label: "Dashboard", area: "dashboard", group: "Overview", icon: "grid" },
  home: { href: "/", label: "Home", area: "dashboard", group: "Overview", icon: "grid" },
  account: { href: "/account", label: "My account", area: "account", group: "Account", icon: "user" },
} satisfies Record<string, MenuItem>;

const MENUS: Record<Role, MenuItem[]> = {
  // Admin registers members with the button on the Members page.
  Admin: [ITEM.members, ITEM.renew, ITEM.plans, ITEM.staff, ITEM.roleChanges, ITEM.account],
  Receptionist: [ITEM.members, ITEM.renew, ITEM.register, ITEM.account],
  Trainer: [ITEM.dashboard, ITEM.account],
  Member: [ITEM.home, ITEM.account],
};

/** The sidebar shows only what the role may open. */
export function menuFor(role: Role): MenuItem[] {
  return MENUS[role].filter((item) => canAccess(role, item.area));
}

export type PhoneTab = { href: string; label: string; icon: string };

/** Bottom bar below 768px. Check-in joins the front desk tabs in Increment 4. */
export function phoneTabsFor(role: Role): PhoneTab[] {
  if (role === "Admin" || role === "Receptionist") {
    return [
      { href: "/members", label: "Members", icon: "users" },
      { href: "/members/new", label: "Register", icon: "userPlus" },
      { href: "/menu", label: "Menu", icon: "menu" },
    ];
  }
  if (role === "Trainer") {
    return [
      { href: "/", label: "My members", icon: "users" },
      { href: "/account", label: "Account", icon: "user" },
    ];
  }
  return [
    { href: "/", label: "Home", icon: "grid" },
    { href: "/account", label: "Account", icon: "user" },
  ];
}

/** Where each role lands after login. */
export function homeFor(role: Role): string {
  return role === "Admin" || role === "Receptionist" ? "/members" : "/";
}
