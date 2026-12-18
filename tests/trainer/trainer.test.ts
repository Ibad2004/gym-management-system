import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/guard";
import { checkIn } from "@/lib/checkin";
import { registerMember } from "@/lib/members/register";
import { assignedMembers } from "@/lib/trainer";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW } from "../helpers/factory";

async function fixture() {
  const month = await makePlan({ name: "Monthly", days: 30, price: 3000 });
  const week = await makePlan({ name: "Weekly", days: 7, price: 900 });
  const desk = await makeUser({ role: "Receptionist" });
  const mine = await makeUser({ role: "Trainer" });
  const other = await makeUser({ role: "Trainer" });
  const add = (name: string, phone: string, planId: number, trainerId: number, amount: string) =>
    registerMember(desk.id, { name, phone, planId, trainerId: String(trainerId), amount, method: "CASH" }, NOW);
  const late = await add("Later Ending", "03001110001", month.id, mine.id, "2500");
  const soon = await add("Sooner Ending", "03001110002", week.id, mine.id, "900");
  const theirs = await add("Not Mine", "03001110003", month.id, other.id, "0");
  return { mine, other, late, soon, theirs };
}

describe("trainer: my members", () => {
  it("FR-TRN-1, FR-USR-7, NFR-PRIV-1: a trainer gets only their own members, soonest end date first", async () => {
    const { mine, other } = await fixture();
    expect((await assignedMembers(mine.id, NOW)).map((m) => m.name)).toEqual(["Sooner Ending", "Later Ending"]);
    expect((await assignedMembers(other.id, NOW)).map((m) => m.name)).toEqual(["Not Mine"]);
  });

  it("FR-TRN-2, NFR-PRIV-1: each card has visits this month, last visit, end date and dues, and no phone or payments", async () => {
    const { mine, late } = await fixture();
    const id = String(late.memberId);
    await checkIn({ kind: "memberId", code: id }, new Date("2026-12-18T09:00:00+05:00"));
    await checkIn({ kind: "memberId", code: id }, new Date("2026-12-20T09:00:00+05:00"));
    const row = (await assignedMembers(mine.id, new Date("2026-12-21T09:00:00+05:00")))[1]!;
    expect(row).toEqual({
      id: late.memberId,
      name: "Later Ending",
      planName: "Monthly",
      status: "Active",
      visitsThisMonth: 2,
      lastVisit: new Date("2026-12-20T09:00:00+05:00"),
      endDate: "2027-01-15",
      daysToEnd: 25,
      dues: 500,
    });
    // The next month starts counting again but still knows the last visit.
    const january = (await assignedMembers(mine.id, new Date("2027-01-01T00:30:00+05:00")))[1]!;
    expect(january).toMatchObject({ visitsThisMonth: 0, lastVisit: new Date("2026-12-20T09:00:00+05:00") });
  });

  it("FR-TRN-2, FR-USR-7, NFR-SEC-2: a trainer cannot open any member by address, and only trainers open My members", async () => {
    const { mine } = await fixture();
    cookieJar.set(SESSION_COOKIE, await createSession(mine.id));
    await prisma.user.update({ where: { id: mine.id }, data: { mustChangePassword: false } });
    expect(await redirectOf(() => requireUser("myMembers"))).toBeNull();
    // Every page about one member belongs to the "members" area.
    expect(await redirectOf(() => requireUser("members"))).toBe("/not-allowed");
    const page = readFileSync(join(process.cwd(), "src", "app", "(app)", "my-members", "page.tsx"), "utf8");
    expect(page).toContain('await requireUser("myMembers")');
    expect(page).toContain("assignedMembers(user.id)");
    for (const role of ["Admin", "Receptionist", "Member"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(() => requireUser("myMembers"))).toBe("/not-allowed");
    }
  });
});
