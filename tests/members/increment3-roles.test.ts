import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canAccess, phoneTabsFor } from "@/lib/auth/permissions";
import type { Role } from "@/generated/prisma/enums";

const app = join(process.cwd(), "src", "app");
const read = (file: string) => readFileSync(join(app, file), "utf8");

describe("increment 3 role checks and phone bar", () => {
  it("FR-USR-7, NFR-SEC-2: every new page and action file checks the right area on the server", () => {
    for (const [file, area] of [
      ["(app)/members/[id]/edit/page.tsx", "members"],
      ["(app)/members/[id]/pay/page.tsx", "members"],
      ["(app)/members/[id]/renew/page.tsx", "members"],
      ["(app)/menu/page.tsx", "dashboard"],
    ] as const) {
      expect(read(file), file).toMatch(new RegExp(`await requireUser\\("${area}"\\)`));
    }
    // Renewing is reached from the member profile only: there is no list page of its own.
    expect(existsSync(join(app, "(app)/renew/page.tsx"))).toBe(false);
    // Each payment action checks its own area: recording for the front desk, reversing for the Admin.
    const payments = read("actions/payments.ts");
    expect(payments).toMatch(/export async function recordPaymentAction[\s\S]*?await requireUser\("members"\)/);
    expect(payments).toMatch(/export async function reversePaymentAction[\s\S]*?await requireUser\("reversals"\)/);
    expect((payments.match(/export async function \w+/g) ?? []).length).toBe(2);
  });

  it("FR-PAY-3, FR-USR-7: only the Admin may reverse a payment", () => {
    const roles: Role[] = ["Admin", "Receptionist", "Trainer", "Member"];
    expect(roles.filter((r) => canAccess(r, "reversals"))).toEqual(["Admin"]);
  });

  it("NFR-USE-2: the phone bottom bar shows each role its own places", () => {
    const labels = (role: Role) => phoneTabsFor(role).map((t) => t.label);
    expect(labels("Admin")).toEqual(["Check-in", "Members", "Menu"]);
    expect(labels("Receptionist")).toEqual(["Check-in", "Members", "Register", "Menu"]);
    expect(labels("Trainer")).toEqual(["My members", "Account"]);
    expect(labels("Member")).toEqual(["Home", "History", "Account"]);
    // Every tab leads to a page the role may open.
    const area = { "/check-in": "checkin", "/my-members": "myMembers", "/history": "memberApp", "/members": "members", "/members/new": "members", "/menu": "dashboard", "/": "dashboard", "/account": "account" } as const;
    for (const role of ["Admin", "Receptionist", "Trainer", "Member"] as Role[]) {
      for (const tab of phoneTabsFor(role)) expect(canAccess(role, area[tab.href as keyof typeof area]), `${role} ${tab.href}`).toBe(true);
    }
  });
});

describe("phone top bar", () => {
  it("NFR-USE-2: every page heading is drawn in the phone top bar as one line with an ellipsis", () => {
    const ui = readFileSync(join(process.cwd(), "src", "components", "ui.tsx"), "utf8");
    const heading = ui.match(/<h1 className="([^"]+)"/)?.[1] ?? "";
    for (const name of ["max-md:fixed", "max-md:top-0", "max-md:truncate", "max-md:text-white"]) expect(heading).toContain(name);
  });
});
