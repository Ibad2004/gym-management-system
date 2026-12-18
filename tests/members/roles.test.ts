import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { canAccess, homeFor } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/guard";
import { createPlanAction, setPlanActiveAction, updatePlanPriceAction } from "@/app/actions/plans";
import { assignTrainerAction, registerMemberAction, setMemberActiveAction } from "@/app/actions/members";
import { getMemberHome } from "@/lib/members/queries";
import { registerMember } from "@/lib/members/register";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW } from "../helpers/factory";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

async function signInAs(role: Role) {
  cookieJar.clear();
  const user = await makeUser({ role });
  cookieJar.set(SESSION_COOKIE, await createSession(user.id));
  return user;
}

async function fixture() {
  const plan = await makePlan({ name: "Monthly" });
  const staff = await makeUser({ role: "Receptionist" });
  const r = await registerMember(staff.id, { name: "Ali Raza", phone: "03001112223", planId: plan.id, amount: "0", method: "CASH" }, NOW);
  return { plan, memberId: r.memberId };
}

const memberActions = (planId: number, memberId: number) => [
  () => registerMemberAction(undefined, form({ name: "Sneaky", phone: "03117778889", planId: String(planId), amount: "0", method: "CASH" })),
  () => setMemberActiveAction(undefined, form({ memberId: String(memberId), active: "false" })),
  () => assignTrainerAction(undefined, form({ memberId: String(memberId), trainerId: "none" })),
];

const planActions = (planId: number) => [
  () => createPlanAction(undefined, form({ name: "Sneaky plan", days: "30", price: "1" })),
  () => updatePlanPriceAction(undefined, form({ planId: String(planId), price: "1" })),
  () => setPlanActiveAction(undefined, form({ planId: String(planId), active: "false" })),
];

async function nothingChanged(planId: number, memberId: number) {
  expect(await prisma.plan.count()).toBe(1);
  expect(await prisma.plan.findUniqueOrThrow({ where: { id: planId } })).toMatchObject({ pricePkr: 3000, isActive: true });
  expect(await prisma.member.count()).toBe(1);
  expect((await prisma.member.findUniqueOrThrow({ where: { id: memberId } })).isActive).toBe(true);
}

describe("increment 2 role checks", () => {
  it("FR-USR-7, NFR-SEC-2: Plans is Admin only; Members is Admin and Receptionist only", () => {
    const roles: Role[] = ["Admin", "Receptionist", "Trainer", "Member"];
    for (const role of roles) {
      expect(canAccess(role, "plans")).toBe(role === "Admin");
      expect(canAccess(role, "members")).toBe(role === "Admin" || role === "Receptionist");
    }
  });

  it("FR-USR-7, NFR-SEC-2: signed-out users are sent to login from every new page area and action", async () => {
    const { plan, memberId } = await fixture();
    expect(await redirectOf(() => requireUser("plans"))).toBe("/login");
    expect(await redirectOf(() => requireUser("members"))).toBe("/login");
    for (const call of [...memberActions(plan.id, memberId), ...planActions(plan.id)]) {
      expect(await redirectOf(call)).toBe("/login");
    }
    await nothingChanged(plan.id, memberId);
  });

  it("FR-USR-7, NFR-SEC-2, NFR-PRIV-1: Trainer and Member are refused on every new page area and action", async () => {
    const { plan, memberId } = await fixture();
    for (const role of ["Trainer", "Member"] as const) {
      await signInAs(role);
      expect(await redirectOf(() => requireUser("plans"))).toBe("/not-allowed");
      expect(await redirectOf(() => requireUser("members"))).toBe("/not-allowed");
      for (const call of [...memberActions(plan.id, memberId), ...planActions(plan.id)]) {
        expect(await redirectOf(call)).toBe("/not-allowed");
      }
    }
    await nothingChanged(plan.id, memberId);
  });

  it("FR-USR-7, NFR-SEC-2: a Receptionist is refused on Plans but may use the member actions", async () => {
    const { plan, memberId } = await fixture();
    await signInAs("Receptionist");
    expect(await redirectOf(() => requireUser("plans"))).toBe("/not-allowed");
    for (const call of planActions(plan.id)) expect(await redirectOf(call)).toBe("/not-allowed");
    await nothingChanged(plan.id, memberId);

    const result = await registerMemberAction(
      undefined,
      form({ name: "Front Desk Add", phone: "03117778889", planId: String(plan.id), amount: "3000", method: "CASH" }),
    );
    expect(result?.registered?.memberCode).toMatch(/^GYM-\d{4}$/);
    const refused = await registerMemberAction(
      undefined,
      form({ name: "Too Much", phone: "03227778889", planId: String(plan.id), amount: "3001", method: "CASH" }),
    );
    expect(refused).toMatchObject({ error: "The amount cannot be more than the plan price.", values: { name: "Too Much" } });
  });

  it("FR-USR-7, NFR-SEC-2: an Admin may use the plan actions", async () => {
    await signInAs("Admin");
    expect(await createPlanAction(undefined, form({ name: "Quarterly", days: "90", price: "8,000" }))).toMatchObject({
      message: "Plan saved",
    });
    const plan = await prisma.plan.findFirstOrThrow({ where: { name: "Quarterly" } });
    expect(await updatePlanPriceAction(undefined, form({ planId: String(plan.id), price: "8500" }))).toMatchObject({
      message: "A new price applies to later purchases only.",
    });
    expect(await setPlanActiveAction(undefined, form({ planId: String(plan.id), active: "false" }))).toMatchObject({
      message: "Quarterly deactivated. Old memberships keep their history.",
    });
  });

  it("FR-USR-7, NFR-SEC-2: every new page and action file checks the right area on the server", () => {
    const app = join(process.cwd(), "src", "app");
    const expectArea = (file: string, area: string) =>
      expect(readFileSync(join(app, file), "utf8"), file).toMatch(new RegExp(`await requireUser\\("${area}"\\)`));
    expectArea("(app)/plans/page.tsx", "plans");
    expectArea("(app)/members/page.tsx", "members");
    expectArea("(app)/members/new/page.tsx", "members");
    expectArea("(app)/members/[id]/page.tsx", "members");

    for (const [file, area] of [
      ["actions/plans.ts", "plans"],
      ["actions/members.ts", "members"],
    ] as const) {
      const source = readFileSync(join(app, file), "utf8");
      const exported = source.match(/export async function \w+/g) ?? [];
      const guarded = source.match(new RegExp(`await requireUser\\("${area}"\\)`, "g")) ?? [];
      expect(guarded.length, file).toBe(exported.length);
    }
  });

  it("FR-MP-1, FR-USR-7, NFR-PRIV-1: a member lands on their home with code, plan, end date and status, and cannot open staff pages; staff land on their own start page", async () => {
    const { memberId } = await fixture();
    expect(homeFor("Member")).toBe("/");
    expect(homeFor("Admin")).toBe("/dashboard");
    expect(homeFor("Receptionist")).toBe("/check-in");
    expect(homeFor("Trainer")).toBe("/my-members");

    const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
    const home = await getMemberHome(member.userId, "2026-12-20");
    expect(home?.member.memberCode).toBe("GYM-0001");
    expect(home?.latest?.plan.name).toBe("Monthly");
    expect(home?.latest?.endDate.toISOString().slice(0, 10)).toBe("2027-01-15");
    expect(home?.status).toBe("Active");

    cookieJar.set(SESSION_COOKIE, await createSession(member.userId));
    await prisma.user.update({ where: { id: member.userId }, data: { mustChangePassword: false } });
    expect(await redirectOf(() => requireUser("dashboard"))).toBeNull();
    for (const area of ["members", "plans", "staff", "roleChanges"] as const) {
      expect(await redirectOf(() => requireUser(area))).toBe("/not-allowed");
    }
  });
});
