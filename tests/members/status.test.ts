import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { duesOf, memberStatus } from "@/lib/members/status";
import { getMemberProfile, listMembers } from "@/lib/members/queries";
import { registerMember } from "@/lib/members/register";
import { setMemberActive } from "@/lib/members/manage";
import { makePlan, makeUser, NOW } from "../helpers/factory";

describe("derived status and dues", () => {
  it("FR-MEM-6: Active up to and including the end date, Expired the day after, Inactive when deactivated", () => {
    expect(memberStatus(true, "2027-01-15", "2027-01-14")).toBe("Active");
    expect(memberStatus(true, "2027-01-15", "2027-01-15")).toBe("Active");
    expect(memberStatus(true, "2027-01-15", "2027-01-16")).toBe("Expired");
    expect(memberStatus(false, "2027-01-15", "2027-01-10")).toBe("Inactive");
    expect(memberStatus(true, null, "2027-01-10")).toBe("Expired");
  });

  it("FR-MEM-6: list and profile derive the same status from the database on each day", async () => {
    const staff = await makeUser({ role: "Receptionist" });
    const plan = await makePlan({ days: 30 });
    const r = await registerMember(staff.id, { name: "Ali Raza", phone: "03001112223", planId: plan.id, amount: "0", method: "CASH" }, NOW);
    // Ends 2027-01-15.
    for (const [today, expected] of [
      ["2027-01-15", "Active"],
      ["2027-01-16", "Expired"],
    ] as const) {
      expect((await getMemberProfile(r.memberId, today))!.status).toBe(expected);
      expect((await listMembers({}, today)).rows[0]!.status).toBe(expected);
    }
    await setMemberActive(r.memberId, false);
    expect((await getMemberProfile(r.memberId, "2027-01-01"))!.status).toBe("Inactive");
    expect((await listMembers({}, "2027-01-01")).rows[0]!.status).toBe("Inactive");
  });

  it("FR-MEM-6, FR-PAY-6: status and dues are not stored in any table", async () => {
    const columns = await prisma.$queryRaw<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name IN ('members', 'memberships', 'payments', 'users')`;
    const names = columns.map((c) => c.column_name);
    expect(names.filter((n) => /status|dues|balance/.test(n))).toEqual([]);
  });

  it("FR-PAY-6: dues are the saved price minus payments, reversals counted as negative", async () => {
    expect(duesOf(3000, [])).toBe(3000);
    expect(duesOf(3000, [{ amountPkr: 2500 }])).toBe(500);
    expect(duesOf(3000, [{ amountPkr: 3000 }, { amountPkr: -3000 }, { amountPkr: 1000 }])).toBe(2000);

    const staff = await makeUser({ role: "Receptionist" });
    const plan = await makePlan({ price: 3000 });
    const r = await registerMember(staff.id, { name: "Ayesha Noor", phone: "03002223334", planId: plan.id, amount: "2500", method: "CASH" }, NOW);
    const ms = await prisma.membership.findFirstOrThrow();
    const pay = await prisma.payment.findFirstOrThrow();
    await prisma.payment.create({
      // A reversal must give a reason (database rule since the reversal screen).
      data: { membershipId: ms.id, recordedBy: staff.id, reversesId: pay.id, amountPkr: -2500, method: "CASH", reason: "Wrong amount" },
    });

    const profile = (await getMemberProfile(r.memberId, "2026-12-20"))!;
    expect(profile.paid).toBe(0);
    expect(profile.dues).toBe(3000);
    expect((await listMembers({}, "2026-12-20")).rows[0]!.dues).toBe(3000);
  });

  it("FR-PAY-6: only the latest membership counts for dues", async () => {
    const staff = await makeUser({ role: "Receptionist" });
    const plan = await makePlan({ price: 3000 });
    const r = await registerMember(staff.id, { name: "Bilal Ahmed", phone: "03003334445", planId: plan.id, amount: "1000", method: "CASH" }, NOW);
    await prisma.membership.create({
      data: { memberId: r.memberId, planId: plan.id, priceAtPurchase: 3200, startDate: new Date("2027-01-16"), endDate: new Date("2027-02-14") },
    });
    expect((await getMemberProfile(r.memberId, "2027-01-20"))!.dues).toBe(3200);
  });
});
