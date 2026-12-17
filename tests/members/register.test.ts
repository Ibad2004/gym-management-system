import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { login } from "@/lib/auth/login";
import { MESSAGES, MemberRuleError, registerMember } from "@/lib/members/register";
import { fromDbDate } from "@/lib/dates";
import { makePlan, makeUser, NOW } from "../helpers/factory";

async function setup(price = 3000, days = 30) {
  const staff = await makeUser({ role: "Receptionist" });
  const plan = await makePlan({ name: "Monthly", price, days });
  return { staff, plan };
}

function input(planId: number, extra: Record<string, unknown> = {}) {
  return { name: "Zainab Ali", phone: "0311 2223334", planId, amount: "3000", method: "CASH", ...extra };
}

async function counts() {
  return {
    users: await prisma.user.count({ where: { role: "Member" } }),
    members: await prisma.member.count(),
    memberships: await prisma.membership.count(),
    payments: await prisma.payment.count(),
  };
}

describe("register member", () => {
  it("FR-MEM-1, FR-MEM-2, FR-PAY-1: creates user, member, membership and first payment together", async () => {
    const { staff, plan } = await setup();
    const r = await registerMember(staff.id, input(plan.id, { email: "Zainab@Mail.test", emergencyContact: "Ali 0300 1112223" }), NOW);

    const member = await prisma.member.findUniqueOrThrow({ where: { id: r.memberId }, include: { user: true } });
    expect(member.user).toMatchObject({ name: "Zainab Ali", role: "Member", phone: "03112223334", email: "zainab@mail.test" });
    expect(member.emergencyContact).toBe("Ali 0300 1112223");
    expect(await counts()).toEqual({ users: 1, members: 1, memberships: 1, payments: 1 });

    const payment = await prisma.payment.findFirstOrThrow();
    expect(payment).toMatchObject({ amountPkr: 3000, method: "CASH", recordedBy: staff.id, receiptNo: r.receiptNo });
  });

  it("FR-MEM-1, NFR-REL-2: if a step fails inside the transaction nothing is saved", async () => {
    const { plan } = await setup();
    // The payment insert fails (unknown recorder) after user, member and membership were written.
    await expect(registerMember(999_999, input(plan.id), NOW)).rejects.toThrow();
    expect(await counts()).toEqual({ users: 0, members: 0, memberships: 0, payments: 0 });
  });

  it("FR-MEM-1, FR-PAY-5: membership starts today in Karachi, ends start + days - 1, saves the plan price", async () => {
    const { staff, plan } = await setup(3000, 30);
    // 23:30 UTC on 16 Dec is already 17 Dec in Karachi.
    const r = await registerMember(staff.id, input(plan.id), new Date("2026-12-16T23:30:00Z"));
    const ms = await prisma.membership.findFirstOrThrow();
    expect(fromDbDate(ms.startDate)).toBe("2026-12-17");
    expect(fromDbDate(ms.endDate)).toBe("2027-01-15");
    expect(r.endDate).toBe("2027-01-15");
    expect(ms.priceAtPurchase).toBe(3000);
  });

  it("FR-MEM-1, NFR-SEC-3: phone is required and needs at least 10 digits", async () => {
    const { staff, plan } = await setup();
    for (const phone of ["", "   ", "0300-12", "abc"]) {
      await expect(registerMember(staff.id, input(plan.id, { phone }), NOW)).rejects.toThrow(MESSAGES.phone);
    }
    expect(await counts()).toEqual({ users: 0, members: 0, memberships: 0, payments: 0 });
  });

  it("FR-MEM-7: a phone used by anyone is refused in any format, naming the owner", async () => {
    const { staff, plan } = await setup();
    const first = await registerMember(staff.id, input(plan.id, { name: "Hamza Malik", phone: "0300 1234567" }), NOW);
    for (const phone of ["03001234567", "+92 300 1234567", "92-300-123-4567", "0300-1234567"]) {
      await expect(registerMember(staff.id, input(plan.id, { phone }), NOW)).rejects.toThrow(
        `This phone number is already used by Hamza Malik (${first.memberCode}).`,
      );
    }
    // Also a staff member's phone.
    await makeUser({ role: "Trainer", name: "Sana Tariq", phone: "03215556667" });
    await expect(registerMember(staff.id, input(plan.id, { phone: "+92 321 5556667" }), NOW)).rejects.toThrow(
      "This phone number is already used by Sana Tariq (Trainer).",
    );
    expect(await prisma.member.count()).toBe(1);
  });

  it("FR-MEM-1: the database refuses a Member account without a phone", async () => {
    await expect(makeUser({ role: "Member", phone: null })).rejects.toThrow();
  });

  it("FR-MEM-7: two registrations of the same phone at once: one wins, the other gets the message", async () => {
    const { staff, plan } = await setup();
    const results = await Promise.allSettled([
      registerMember(staff.id, input(plan.id, { name: "A Person" }), NOW),
      registerMember(staff.id, input(plan.id, { name: "B Person" }), NOW),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(MemberRuleError);
    expect(rejected.reason.message).toMatch(/^This phone number is already used by /);
  });

  it("FR-AUTH-7, FR-AUTH-9: a one-time password is returned once, stored only as a hash, and must be changed at first login", async () => {
    const { staff, plan } = await setup();
    const a = await registerMember(staff.id, input(plan.id), NOW);
    const b = await registerMember(staff.id, input(plan.id, { phone: "03334445556" }), NOW);
    expect(a.oneTimePassword).not.toBe(b.oneTimePassword);

    const user = await prisma.user.findFirstOrThrow({ where: { phone: "03112223334" } });
    expect(user.mustChangePassword).toBe(true);
    expect(user.passwordHash).not.toContain(a.oneTimePassword);
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword(a.oneTimePassword, user.passwordHash)).toBe(true);

    const result = await login("0311-222-3334", a.oneTimePassword);
    expect(result.ok && result.mustChangePassword).toBe(true);
  });

  it("FR-MEM-2: member codes come from a sequence: GYM-0001, GYM-0002", async () => {
    const { staff, plan } = await setup();
    const a = await registerMember(staff.id, input(plan.id), NOW);
    const b = await registerMember(staff.id, input(plan.id, { phone: "03334445556" }), NOW);
    expect([a.memberCode, b.memberCode]).toEqual(["GYM-0001", "GYM-0002"]);
  });

  it("FR-MEM-2, FR-PAY-2: member codes and receipt numbers stay unique under simultaneous registrations", async () => {
    const { staff, plan } = await setup();
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => registerMember(staff.id, input(plan.id, { phone: `0345000000${i}` }), NOW)),
    );
    expect(new Set(results.map((r) => r.memberCode)).size).toBe(6);
    expect(new Set(results.map((r) => r.receiptNo)).size).toBe(6);
    for (const r of results) {
      expect(r.memberCode).toMatch(/^GYM-\d{4}$/);
      expect(r.receiptNo).toMatch(/^R-\d{6}$/);
    }
  });

  it("FR-PAY-1, NFR-SEC-3: amount must be given, whole rupees, 0 up to the plan price", async () => {
    const { staff, plan } = await setup(3000);
    await expect(registerMember(staff.id, input(plan.id, { amount: "" }), NOW)).rejects.toThrow(MESSAGES.amountEmpty);
    await expect(registerMember(staff.id, input(plan.id, { amount: "3001" }), NOW)).rejects.toThrow(MESSAGES.amountTooHigh);
    await expect(registerMember(staff.id, input(plan.id, { amount: "-5" }), NOW)).rejects.toThrow(MESSAGES.amountInvalid);
    await expect(registerMember(staff.id, input(plan.id, { amount: "12.5" }), NOW)).rejects.toThrow(MESSAGES.amountInvalid);
    expect(await counts()).toEqual({ users: 0, members: 0, memberships: 0, payments: 0 });

    const part = await registerMember(staff.id, input(plan.id, { amount: "2,500", method: "BANK_TRANSFER" }), NOW);
    expect(part).toMatchObject({ amountPaid: 2500, dues: 500, receiptNo: "R-000001" });
    expect((await prisma.payment.findFirstOrThrow()).method).toBe("BANK_TRANSFER");
  });

  it("FR-PAY-1, FR-PAY-6: paying 0 registers the member with the full price as dues and no receipt", async () => {
    const { staff, plan } = await setup(3000);
    const r = await registerMember(staff.id, input(plan.id, { amount: "0" }), NOW);
    expect(r).toMatchObject({ amountPaid: 0, dues: 3000, receiptNo: null });
    expect(await prisma.payment.count()).toBe(0);
  });

  it("FR-PAY-1, NFR-SEC-3: method must be Cash or Bank transfer", async () => {
    const { staff, plan } = await setup();
    await expect(registerMember(staff.id, input(plan.id, { method: "CARD" }), NOW)).rejects.toThrow(MESSAGES.method);
  });

  it("FR-MEM-1, FR-MEM-5: name is required; trainer is optional but must be an active Trainer", async () => {
    const { staff, plan } = await setup();
    await expect(registerMember(staff.id, input(plan.id, { name: " " }), NOW)).rejects.toThrow(MESSAGES.name);

    const trainer = await makeUser({ role: "Trainer" });
    const offTrainer = await makeUser({ role: "Trainer", isActive: false });
    const receptionist = await makeUser({ role: "Receptionist" });
    for (const id of [offTrainer.id, receptionist.id, 987654]) {
      await expect(registerMember(staff.id, input(plan.id, { trainerId: String(id) }), NOW)).rejects.toThrow(MESSAGES.trainer);
    }
    const r = await registerMember(staff.id, input(plan.id, { trainerId: String(trainer.id) }), NOW);
    expect((await prisma.member.findUniqueOrThrow({ where: { id: r.memberId } })).trainerId).toBe(trainer.id);
  });

  it("FR-MEM-7: an email already used is refused; an empty email is allowed", async () => {
    const { staff, plan } = await setup();
    await makeUser({ email: "taken@gym.test", name: "Ayesha Noor" });
    await expect(registerMember(staff.id, input(plan.id, { email: "TAKEN@gym.test" }), NOW)).rejects.toThrow(
      "This email is already used by Ayesha Noor (Receptionist).",
    );
    await expect(registerMember(staff.id, input(plan.id, { email: "not-an-email" }), NOW)).rejects.toThrow(MESSAGES.email);
    const r = await registerMember(staff.id, input(plan.id, { email: "" }), NOW);
    expect((await prisma.user.findFirstOrThrow({ where: { member: { id: r.memberId } } })).email).toBeNull();
  });
});
