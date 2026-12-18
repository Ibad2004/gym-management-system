import type { Role } from "@/generated/prisma/enums";

export type Area =
  | "dashboard" // any signed-in user: the shell and the start page that forwards to the role's own page
  | "reports" // the Admin's Dashboard
  | "checkin"
  | "myMembers"
  | "memberApp"
  | "staff"
  | "roleChanges"
  | "account"
  | "plans"
  | "members"
  | "reversals";

const ACCESS: Record<Area, readonly Role[]> = {
  dashboard: ["Admin", "Receptionist", "Trainer", "Member"],
  staff: ["Admin"],
  roleChanges: ["Admin"],
  account: ["Admin", "Receptionist", "Trainer", "Member"],
  reports: ["Admin"],
  checkin: ["Admin", "Receptionist"],
  myMembers: ["Trainer"],
  memberApp: ["Member"],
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
  checkin: { href: "/check-in", label: "Check-in", area: "checkin", group: "Front desk", icon: "scan" },
  members: { href: "/members", label: "Members", area: "members", group: "Front desk", icon: "users" },
  register: { href: "/members/new", label: "Register member", area: "members", group: "Front desk", icon: "userPlus" },
  myMembers: { href: "/my-members", label: "My members", area: "myMembers", group: "Trainer", icon: "users" },
  dashboard: { href: "/dashboard", label: "Dashboard", area: "reports", group: "Management", icon: "grid" },
  plans: { href: "/plans", label: "Plans", area: "plans", group: "Management", icon: "tag" },
  staff: { href: "/staff", label: "Staff and roles", area: "staff", group: "Management", icon: "shield" },
  roleChanges: { href: "/role-changes", label: "Role changes", area: "roleChanges", group: "Management", icon: "list" },
  home: { href: "/", label: "Home", area: "memberApp", group: "Member", icon: "grid" },
  history: { href: "/history", label: "History", area: "memberApp", group: "Member", icon: "list" },
  account: { href: "/account", label: "My account", area: "account", group: "Account", icon: "user" },
} satisfies Record<string, MenuItem>;

const MENUS: Record<Role, MenuItem[]> = {
  // Admin registers members with the button on the Members page.
  Admin: [ITEM.checkin, ITEM.members, ITEM.dashboard, ITEM.plans, ITEM.staff, ITEM.roleChanges, ITEM.account],
  Receptionist: [ITEM.checkin, ITEM.members, ITEM.register, ITEM.account],
  Trainer: [ITEM.myMembers, ITEM.account],
  Member: [ITEM.home, ITEM.history, ITEM.account],
};

/** The sidebar shows only what the role may open. */
export function menuFor(role: Role): MenuItem[] {
  return MENUS[role].filter((item) => canAccess(role, item.area));
}

export type PhoneTab = { href: string; label: string; icon: string };

/** Bottom bar: below 768px for staff, on every width for members. */
export function phoneTabsFor(role: Role): PhoneTab[] {
  const checkin = { href: "/check-in", label: "Check-in", icon: "scan" };
  const members = { href: "/members", label: "Members", icon: "users" };
  const menu = { href: "/menu", label: "Menu", icon: "menu" };
  if (role === "Admin") return [checkin, members, menu];
  if (role === "Receptionist") return [checkin, members, { href: "/members/new", label: "Register", icon: "userPlus" }, menu];
  if (role === "Trainer") {
    return [
      { href: "/my-members", label: "My members", icon: "users" },
      { href: "/account", label: "Account", icon: "user" },
    ];
  }
  return [
    { href: "/", label: "Home", icon: "grid" },
    { href: "/history", label: "History", icon: "list" },
    { href: "/account", label: "Account", icon: "user" },
  ];
}

const HOME: Record<Role, string> = { Admin: "/dashboard", Receptionist: "/check-in", Trainer: "/my-members", Member: "/" };

/** Where each role lands after login. */
export function homeFor(role: Role): string {
  return HOME[role];
}
