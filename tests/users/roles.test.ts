import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { canAccess, menuFor } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/guard";
import { changeRoleAction, createStaffAction, setActiveAction } from "@/app/actions/staff";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makeUser } from "../helpers/factory";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

async function signInAs(role: Role) {
  const user = await makeUser({ role });
  cookieJar.set(SESSION_COOKIE, await createSession(user.id));
  return user;
}

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return name === "page.tsx" ? [path] : [];
  });
}

describe("role checks", () => {
  it("FR-USR-7, NFR-SEC-2: only Admin may open staff and role-change areas; everyone may open the dashboard", () => {
    const roles: Role[] = ["Admin", "Receptionist", "Trainer", "Member"];
    for (const role of roles) {
      expect(canAccess(role, "dashboard")).toBe(true);
      expect(canAccess(role, "account")).toBe(true);
      expect(canAccess(role, "staff")).toBe(role === "Admin");
      expect(canAccess(role, "roleChanges")).toBe(role === "Admin");
    }
  });

  it("Extra: the sidebar menu depends on the role", () => {
    // Front desk for Admin and Receptionist, management for Admin only.
    expect(menuFor("Admin").map((i) => [i.group, i.href])).toEqual([
      ["Front desk", "/check-in"],
      ["Front desk", "/members"],
      ["Management", "/dashboard"],
      ["Management", "/plans"],
      ["Management", "/staff"],
      ["Management", "/role-changes"],
      ["Account", "/account"],
    ]);
    expect(menuFor("Receptionist").map((i) => [i.group, i.label])).toEqual([
      ["Front desk", "Check-in"],
      ["Front desk", "Members"],
      ["Front desk", "Register member"],
      ["Account", "My account"],
    ]);
    expect(menuFor("Trainer").map((i) => [i.group, i.href])).toEqual([
      ["Trainer", "/my-members"],
      ["Account", "/account"],
    ]);
    expect(menuFor("Member").map((i) => i.href)).toEqual(["/", "/history", "/account"]);
    for (const role of ["Receptionist", "Trainer", "Member"] as const) {
      const hrefs = menuFor(role).map((i) => i.href);
      expect(hrefs).not.toContain("/staff");
      expect(hrefs).not.toContain("/role-changes");
      expect(hrefs).not.toContain("/plans");
      expect(hrefs).not.toContain("/dashboard");
    }
  });

  it("FR-USR-7, NFR-SEC-2: without a session every protected area sends the user to /login", async () => {
    expect(await redirectOf(() => requireUser("dashboard"))).toBe("/login");
    cookieJar.set(SESSION_COOKIE, "forged-token");
    expect(await redirectOf(() => requireUser("staff"))).toBe("/login");
  });

  it("FR-USR-7, NFR-SEC-2: a non-Admin is turned away from Admin pages on the server", async () => {
    for (const role of ["Receptionist", "Trainer", "Member"] as const) {
      cookieJar.clear();
      await signInAs(role);
      expect(await redirectOf(() => requireUser("staff"))).toBe("/not-allowed");
      expect(await redirectOf(() => requireUser("roleChanges"))).toBe("/not-allowed");
      expect(await redirectOf(() => requireUser("dashboard"))).toBeNull();
    }
  });

  it("FR-USR-1, FR-USR-2, FR-USR-3, FR-USR-7, NFR-SEC-2: Admin server actions refuse non-Admin callers and change nothing", async () => {
    const admin = await makeUser({ role: "Admin" });
    await signInAs("Receptionist");

    expect(
      await redirectOf(() =>
        createStaffAction(undefined, form({ name: "Sneaky", email: "sneaky@gym.test", role: "Admin" })),
      ),
    ).toBe("/not-allowed");
    expect(
      await redirectOf(() => changeRoleAction(undefined, form({ userId: String(admin.id), role: "Trainer" }))),
    ).toBe("/not-allowed");
    expect(await redirectOf(() => setActiveAction(undefined, form({ userId: String(admin.id), active: "false" })))).toBe(
      "/not-allowed",
    );

    expect(await prisma.user.count({ where: { email: "sneaky@gym.test" } })).toBe(0);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).toMatchObject({
      role: "Admin",
      isActive: true,
    });
  });

  it("FR-USR-1, FR-USR-4: an Admin can use the staff actions, and the last-Admin rule shows as an error", async () => {
    const admin = await signInAs("Admin");
    const created = await createStaffAction(
      undefined,
      form({ name: "New Trainer", email: "new@gym.test", role: "Trainer" }),
    );
    expect(created?.created?.oneTimePassword).toBeTruthy();

    const refused = await changeRoleAction(undefined, form({ userId: String(admin.id), role: "Trainer" }));
    expect(refused?.error).toMatch(/last active Admin/);
  });

  it("FR-USR-7, NFR-SEC-2: every page under the signed-in area checks the role on the server", () => {
    const root = join(process.cwd(), "src", "app", "(app)");
    const pages = pageFiles(root);
    expect(pages.length).toBeGreaterThanOrEqual(5);
    for (const file of pages) {
      expect(readFileSync(file, "utf8"), file).toMatch(/await requireUser\("/);
    }
    const actions = readFileSync(join(process.cwd(), "src", "app", "actions", "staff.ts"), "utf8");
    const exported = actions.match(/export async function \w+/g) ?? [];
    const guarded = actions.match(/await requireUser\("staff"\)/g) ?? [];
    expect(guarded.length).toBe(exported.length);
  });
});
