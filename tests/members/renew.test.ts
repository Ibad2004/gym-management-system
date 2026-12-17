import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { fromDbDate } from "@/lib/dates";
import { registerMember } from "@/lib/members/register";
import { setMemberActive } from "@/lib/members/manage";
import { getMemberProfile, listMembers } from "@/lib/members/queries";
import { RENEW_MESSAGES, renewMembership, renewalPeriod } from "@/lib/members/renew";
import { updatePlanPrice } from "@/lib/plans";
import { renewMembershipAction } from "@/app/actions/members";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW } from "../helpers/factory";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

/** Registered on 17 Dec 2026 on a 30-day plan: 17 Dec 2026 to 15 Jan 2027. */
async function member(amount = "3000") {
  const plan = await makePlan({ name: "Monthly", price: 3000, days: 30 });
  const desk = await makeUser({ role: "Receptionist" });
  const r = await registerMember(desk.id, { name: "Ali Raza", phone: "03001112223", planId: plan.id, amount, method: "CASH" }, NOW);
  return { plan, desk, memberId: r.memberId };
}

const at = (ymd: string) => new Date(`${ymd}T07:00:00Z`); // noon in Karachi

async function periods(memberId: number) {
  const rows = await prisma.membership.findMany({ where: { memberId }, orderBy: { id: "asc" } });
  return rows.map((m) => [fromDbDate(m.startDate), fromDbDate(m.endDate), m.priceAtPurchase]);
}

describe("renew and pay", () => {
  it("FR-REN-1: still active, the new period starts the day after the end date; the end date itself still counts as active", () => {
    expect(renewalPeriod("2027-01-15", "2027-01-10", 30)).toEqual({ stillActive: true, start: "2027-01-16", end: "2027-02-14" });
    expect(renewalPeriod("2027-01-15", "2027-01-15", 30)).toEqual({ stillActive: true, start: "2027-01-16", end: "2027-02-14" });
    expect(renewalPeriod("2027-01-15", "2027-01-16", 30)).toEqual({ stillActive: false, start: "2027-01-16", end: "2027-02-14" });
    expect(renewalPeriod("2027-01-15", "2027-03-01", 90)).toEqual({ stillActive: false, start: "2027-03-01", end: "2027-05-29" });
    expect(renewalPeriod(null, "2027-03-01", 1)).toEqual({ stillActive: false, start: "2027-03-01", end: "2027-03-01" });
  });

  it("FR-REN-1, FR-REN-3: renewing an active member adds a new membership after the current one, with its payment", async () => {
    const { plan, desk, memberId } = await member();
    const r = await renewMembership(desk.id, memberId, { planId: plan.id, amount: "3,000", method: "BANK_TRANSFER" }, at("2027-01-10"));

    expect(r).toMatchObject({ start: "2027-01-16", end: "2027-02-14", amountPaid: 3000, dues: 0 });
    expect(r.receipt).toMatchObject({ receiptNo: "R-000002", amount: 3000, method: "BANK_TRANSFER", planName: "Monthly" });
    // The old membership stays as history.
    expect(await periods(memberId)).toEqual([
      ["2026-12-17", "2027-01-15", 3000],
      ["2027-01-16", "2027-02-14", 3000],
    ]);
    const newest = await prisma.membership.findFirstOrThrow({ where: { memberId }, orderBy: { id: "desc" } });
    expect((await prisma.payment.findFirstOrThrow({ where: { receiptNo: "R-000002" } })).membershipId).toBe(newest.id);
  });

  it("FR-REN-1: renewing an expired member starts today in Karachi", async () => {
    const { plan, desk, memberId } = await member();
    // 20:30 UTC on 28 Feb is already 1 Mar in Karachi.
    const r = await renewMembership(desk.id, memberId, { planId: plan.id, amount: "0", method: "CASH" }, new Date("2027-02-28T20:30:00Z"));
    expect(r).toMatchObject({ start: "2027-03-01", end: "2027-03-30" });
  });

  it("FR-PAY-5, FR-PAY-6: each membership keeps the price of its moment; list and profile show the new end date and its dues", async () => {
    const { plan, desk, memberId } = await member("3000");
    await updatePlanPrice(plan.id, 3500);
    await renewMembership(desk.id, memberId, { planId: plan.id, amount: "1000", method: "CASH" }, at("2027-01-10"));
    await updatePlanPrice(plan.id, 4000);

    expect(await periods(memberId)).toEqual([
      ["2026-12-17", "2027-01-15", 3000],
      ["2027-01-16", "2027-02-14", 3500],
    ]);
    const profile = (await getMemberProfile(memberId, "2027-01-20"))!;
    expect(fromDbDate(profile.latest!.endDate)).toBe("2027-02-14");
    expect(profile.dues).toBe(2500);
    const row = (await listMembers({}, "2027-01-20")).rows[0]!;
    expect([fromDbDate(row.endDate!), row.dues, row.status]).toEqual(["2027-02-14", 2500, "Active"]);
  });

  it("FR-REN-3: paying 0 saves the renewal with no payment and no receipt", async () => {
    const { plan, desk, memberId } = await member();
    const r = await renewMembership(desk.id, memberId, { planId: plan.id, amount: "0", method: "CASH" }, at("2027-01-10"));
    expect(r.receipt).toBeNull();
    expect(r.dues).toBe(3000);
    expect(await prisma.payment.count()).toBe(1);
    expect(await prisma.membership.count()).toBe(2);
  });

  it("FR-REN-3, NFR-SEC-3, NFR-REL-2: wrong input is refused with its message and a failed renewal saves nothing", async () => {
    const { plan, desk, memberId } = await member();
    const old = await makePlan({ name: "Old", isActive: false });
    const renew = (extra: Record<string, string | number>) =>
      renewMembership(desk.id, memberId, { planId: plan.id, amount: "3000", method: "CASH", ...extra }, at("2027-01-10"));

    await expect(renew({ amount: "" })).rejects.toThrow("Enter the amount paid, or 0.");
    await expect(renew({ amount: "3001" })).rejects.toThrow("The amount cannot be more than the price.");
    await expect(renew({ planId: old.id })).rejects.toThrow("Choose an active plan.");
    await expect(renew({ method: "CARD" })).rejects.toThrow("Choose Cash or Bank transfer.");
    // The payment insert fails (unknown recorder) after the membership was written: nothing stays.
    await expect(renewMembership(999_999, memberId, { planId: plan.id, amount: "100", method: "CASH" })).rejects.toThrow();
    expect(await prisma.membership.count()).toBe(1);
    expect(await prisma.payment.count()).toBe(1);

    await setMemberActive(memberId, false);
    await expect(renew({})).rejects.toThrow(RENEW_MESSAGES.inactive);
    expect(await prisma.membership.count()).toBe(1);
  });

  it("FR-REN-1: two renewals of the same member at once give two periods one after the other", async () => {
    const { plan, desk, memberId } = await member();
    const now = at("2027-01-10");
    await Promise.all([
      renewMembership(desk.id, memberId, { planId: plan.id, amount: "0", method: "CASH" }, now),
      renewMembership(desk.id, memberId, { planId: plan.id, amount: "0", method: "CASH" }, now),
    ]);
    expect((await periods(memberId)).map((p) => p.slice(0, 2))).toEqual([
      ["2026-12-17", "2027-01-15"],
      ["2027-01-16", "2027-02-14"],
      ["2027-02-15", "2027-03-16"],
    ]);
  });

  it("FR-REN-3, FR-USR-7, NFR-SEC-2: Admin and Receptionist renew; Trainer and Member are refused on the server", async () => {
    const { plan, memberId } = await member();
    const renew = () =>
      renewMembershipAction(undefined, form({ memberId: String(memberId), planId: String(plan.id), amount: "3000", method: "CASH" }));
    expect(await redirectOf(renew)).toBe("/login");
    for (const role of ["Trainer", "Member"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(renew)).toBe("/not-allowed");
    }
    expect(await prisma.membership.count()).toBe(1);
    for (const role of ["Receptionist", "Admin"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect((await renew())?.renewed?.amountPaid).toBe(3000);
    }
    const refused = await renewMembershipAction(
      undefined,
      form({ memberId: String(memberId), planId: String(plan.id), amount: "9000", method: "CASH" }),
    );
    expect(refused).toMatchObject({ error: "The amount cannot be more than the price.", values: { amount: "9000" } });
  });
});
