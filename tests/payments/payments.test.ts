import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { registerMember } from "@/lib/members/register";
import { getMemberProfile, listMembers } from "@/lib/members/queries";
import { PAYMENT_MESSAGES, getReceipt, recordPayment, reversePayment } from "@/lib/payments";
import { recordPaymentAction, reversePaymentAction } from "@/app/actions/payments";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW } from "../helpers/factory";

const TODAY = "2026-12-17";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

/** A member on a PKR 3,000 plan who paid `firstPayment` at registration. */
async function memberWithDues(firstPayment = "1000") {
  const plan = await makePlan({ name: "Monthly", price: 3000 });
  const desk = await makeUser({ role: "Receptionist", name: "Hina Khan" });
  const admin = await makeUser({ role: "Admin", name: "Imran Siddiqui" });
  const r = await registerMember(desk.id, { name: "Ali Raza", phone: "03001112223", planId: plan.id, amount: firstPayment, method: "CASH" }, NOW);
  return { plan, desk, admin, memberId: r.memberId, memberCode: r.memberCode };
}

async function duesOf(memberId: number) {
  return (await getMemberProfile(memberId, TODAY))!.dues;
}

async function signInAs(role: Role) {
  cookieJar.clear();
  const user = await makeUser({ role });
  cookieJar.set(SESSION_COOKIE, await createSession(user.id));
  return user;
}

describe("payments, receipts and reversals", () => {
  it("FR-PAY-1, FR-PAY-2, NFR-SEC-4: a payment goes to the latest membership with the next receipt number, the user and the time", async () => {
    const { desk, memberId } = await memberWithDues("1000");
    const later = new Date("2026-12-18T07:30:00Z");
    const r = await recordPayment(desk.id, memberId, { amount: "1,500", method: "BANK_TRANSFER" }, later);

    expect(r).toMatchObject({ receiptNo: "R-000002", amount: 1500, method: "BANK_TRANSFER", recordedBy: "Hina Khan", dues: 500 });
    const row = await prisma.payment.findFirstOrThrow({ where: { receiptNo: "R-000002" } });
    expect(row).toMatchObject({ recordedBy: desk.id, paidAt: later, reversesId: null });
    const latest = await prisma.membership.findFirstOrThrow({ where: { memberId } });
    expect(row.membershipId).toBe(latest.id);
    expect(await duesOf(memberId)).toBe(500);
  });

  it("FR-PAY-1, NFR-SEC-3: the amount must be above 0, whole rupees and not more than the dues; method is Cash or Bank transfer", async () => {
    const { desk, memberId } = await memberWithDues("1000");
    for (const amount of ["", "0"]) {
      await expect(recordPayment(desk.id, memberId, { amount, method: "CASH" })).rejects.toThrow("Enter an amount above 0.");
    }
    await expect(recordPayment(desk.id, memberId, { amount: "-5", method: "CASH" })).rejects.toThrow("Enter the amount in whole rupees.");
    await expect(recordPayment(desk.id, memberId, { amount: "2001", method: "CASH" })).rejects.toThrow(
      "The amount cannot be more than the dues.",
    );
    await expect(recordPayment(desk.id, memberId, { amount: "100", method: "CARD" })).rejects.toThrow("Choose Cash or Bank transfer.");
    expect(await prisma.payment.count()).toBe(1);
    await recordPayment(desk.id, memberId, { amount: "2000", method: "CASH" });
    expect(await duesOf(memberId)).toBe(0);
  });

  it("FR-PAY-2: receipt numbers stay unique under two parallel payments, and parallel payments cannot pay more than the dues", async () => {
    const { desk, memberId } = await memberWithDues("0");
    const both = await Promise.all([
      recordPayment(desk.id, memberId, { amount: "1000", method: "CASH" }),
      recordPayment(desk.id, memberId, { amount: "1000", method: "CASH" }),
    ]);
    expect(new Set(both.map((r) => r.receiptNo)).size).toBe(2);

    // 1,000 is due; two payments of 800 at once: one is refused.
    const race = await Promise.allSettled([
      recordPayment(desk.id, memberId, { amount: "800", method: "CASH" }),
      recordPayment(desk.id, memberId, { amount: "800", method: "CASH" }),
    ]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const refused = race.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(refused.reason.message).toBe("The amount cannot be more than the dues.");
    expect(await duesOf(memberId)).toBe(200);
  });

  it("FR-PAY-3, FR-PAY-6, NFR-SEC-4: a reversal adds a negative entry with its own receipt; the original stays and the dues go back up", async () => {
    const { desk, admin, memberId } = await memberWithDues("1000");
    const paid = await recordPayment(desk.id, memberId, { amount: "500", method: "BANK_TRANSFER" });
    expect(await duesOf(memberId)).toBe(1500);

    await expect(reversePayment(admin.id, paid.paymentId, "  ")).rejects.toThrow("Enter the reason for the reversal.");
    const rev = await reversePayment(admin.id, paid.paymentId, "Entered the wrong amount", new Date("2026-12-18T09:00:00Z"));

    expect(rev).toMatchObject({ amount: -500, method: "BANK_TRANSFER", recordedBy: "Imran Siddiqui", reversesReceiptNo: paid.receiptNo });
    expect(rev.receiptNo).not.toBe(paid.receiptNo);
    const row = await prisma.payment.findUniqueOrThrow({ where: { id: rev.paymentId } });
    expect(row).toMatchObject({ reversesId: paid.paymentId, reason: "Entered the wrong amount", recordedBy: admin.id });
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paid.paymentId } })).toMatchObject({ amountPkr: 500 });
    expect(await duesOf(memberId)).toBe(2000);
    const list = await listMembers({ filter: "dues" }, TODAY);
    expect(list.rows[0]?.dues).toBe(2000);
    expect((await getReceipt(paid.paymentId))?.reversedByReceiptNo).toBe(rev.receiptNo);
  });

  it("FR-PAY-3: an original is reversed once, a reversal is never reversed, and two Admins at once leave one reversal", async () => {
    const { admin, memberId } = await memberWithDues("1000");
    const original = await prisma.payment.findFirstOrThrow();
    const other = await makeUser({ role: "Admin" });

    const race = await Promise.allSettled([
      reversePayment(admin.id, original.id, "Wrong member"),
      reversePayment(other.id, original.id, "Wrong member"),
    ]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((race.find((r) => r.status === "rejected") as PromiseRejectedResult).reason.message).toBe(
      PAYMENT_MESSAGES.alreadyReversed,
    );
    const reversal = await prisma.payment.findFirstOrThrow({ where: { reversesId: original.id } });
    await expect(reversePayment(admin.id, reversal.id, "Undo")).rejects.toThrow("A reversal cannot be reversed.");
    expect(await prisma.payment.count()).toBe(2);
    expect(await duesOf(memberId)).toBe(3000);
  });

  it("FR-PAY-3: the database refuses edits, deletes, negative payments and reversals that do not match", async () => {
    const { desk, memberId } = await memberWithDues("1000");
    const original = await prisma.payment.findFirstOrThrow();
    const membershipId = original.membershipId;

    await expect(prisma.payment.update({ where: { id: original.id }, data: { amountPkr: 1 } })).rejects.toThrow();
    await expect(prisma.payment.delete({ where: { id: original.id } })).rejects.toThrow();
    await expect(
      prisma.payment.create({ data: { membershipId, recordedBy: desk.id, amountPkr: -100, method: "CASH" } }),
    ).rejects.toThrow();
    await expect(
      prisma.payment.create({
        data: { membershipId, recordedBy: desk.id, amountPkr: -999, method: "CASH", reversesId: original.id, reason: "x" },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.payment.create({
        data: { membershipId, recordedBy: desk.id, amountPkr: -1000, method: "BANK_TRANSFER", reversesId: original.id, reason: "x" },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.payment.create({ data: { membershipId, recordedBy: desk.id, amountPkr: -1000, method: "CASH", reversesId: original.id } }),
    ).rejects.toThrow();
    expect(await prisma.payment.count()).toBe(1);
    expect(await duesOf(memberId)).toBe(2000);
  });

  it("FR-PAY-3, FR-USR-7, NFR-SEC-2: only an Admin may reverse; a Receptionist is refused on the server and nothing is added", async () => {
    const { memberId } = await memberWithDues("1000");
    const original = await prisma.payment.findFirstOrThrow();
    const reverse = () => reversePaymentAction(undefined, form({ paymentId: String(original.id), reason: "Wrong amount" }));

    expect(await redirectOf(reverse)).toBe("/login");
    for (const role of ["Receptionist", "Trainer", "Member"] as Role[]) {
      await signInAs(role);
      expect(await redirectOf(reverse)).toBe("/not-allowed");
    }
    // Even called directly, the library refuses a non-Admin.
    const desk = await makeUser({ role: "Receptionist" });
    await expect(reversePayment(desk.id, original.id, "Wrong amount")).rejects.toThrow(PAYMENT_MESSAGES.adminOnly);
    expect(await prisma.payment.count()).toBe(1);

    await signInAs("Admin");
    expect(await reversePaymentAction(undefined, form({ paymentId: String(original.id), reason: "" }))).toMatchObject({
      error: "Enter the reason for the reversal.",
    });
    const target = await redirectOf(reverse);
    const reversal = await prisma.payment.findFirstOrThrow({ where: { reversesId: original.id } });
    expect(target).toBe(`/members/${memberId}?receipt=${reversal.id}`);
  });

  it("FR-PAY-1, FR-USR-7, NFR-SEC-2: Admin and Receptionist record payments; Trainer and Member are refused on the server", async () => {
    const { memberId } = await memberWithDues("1000");
    const pay = () => recordPaymentAction(undefined, form({ memberId: String(memberId), amount: "100", method: "CASH" }));
    expect(await redirectOf(pay)).toBe("/login");
    for (const role of ["Trainer", "Member"] as Role[]) {
      await signInAs(role);
      expect(await redirectOf(pay)).toBe("/not-allowed");
    }
    expect(await prisma.payment.count()).toBe(1);
    for (const role of ["Receptionist", "Admin"] as Role[]) {
      await signInAs(role);
      expect((await pay())?.receipt?.amount).toBe(100);
    }
    await signInAs("Receptionist");
    expect(await recordPaymentAction(undefined, form({ memberId: String(memberId), amount: "5000", method: "CASH" }))).toMatchObject({
      error: "The amount cannot be more than the dues.",
      values: { amount: "5000" },
    });
  });

  it("FR-PAY-7: a receipt shows the member, plan, amount, method, who recorded it and when", async () => {
    const { memberId, memberCode } = await memberWithDues("1000");
    const original = await prisma.payment.findFirstOrThrow();
    expect(await getReceipt(original.id)).toMatchObject({
      receiptNo: "R-000001",
      memberId,
      memberName: "Ali Raza",
      memberCode,
      planName: "Monthly",
      price: 3000,
      amount: 1000,
      method: "CASH",
      recordedBy: "Hina Khan",
      paidAt: NOW,
      dues: 2000,
      reversesReceiptNo: null,
    });
    expect(await getReceipt(999_999)).toBeNull();
  });
});
