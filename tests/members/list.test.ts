import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { PAGE_SIZE, listMembers } from "@/lib/members/queries";
import { registerMember } from "@/lib/members/register";
import { assignTrainer, setMemberActive } from "@/lib/members/manage";
import { login } from "@/lib/auth/login";
import { createSession, validateSession } from "@/lib/auth/session";
import { makePlan, makeUser, NOW } from "../helpers/factory";

const TODAY = "2026-12-20";

async function seedMembers() {
  const staff = await makeUser({ role: "Receptionist" });
  const monthly = await makePlan({ name: "Monthly", price: 3000, days: 30 });
  const reg = (name: string, phone: string, amount: string) =>
    registerMember(staff.id, { name, phone, planId: monthly.id, amount, method: "CASH" }, NOW);
  const hamza = await reg("Hamza Malik", "0300 1234567", "3000");
  const ayesha = await reg("Ayesha Noor", "0321-7654321", "2500");
  const bilal = await reg("Bilal Ahmed", "03339998887", "3000");
  // Bilal's membership is already over.
  await prisma.membership.updateMany({
    where: { memberId: bilal.memberId },
    data: { startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30") },
  });
  const zainab = await reg("Zainab Ali", "03451112223", "3000");
  await setMemberActive(zainab.memberId, false);
  return { staff, hamza, ayesha, bilal, zainab };
}

describe("members list", () => {
  it("FR-MEM-6, FR-PAY-4: filter pills count Active, Expired, Inactive and With dues", async () => {
    await seedMembers();
    const list = await listMembers({}, TODAY);
    expect(list.counts).toEqual({ all: 4, active: 2, expired: 1, inactive: 1, dues: 1, ending: 0 });
    expect((await listMembers({ filter: "active" }, TODAY)).rows.map((r) => r.name).sort()).toEqual(["Ayesha Noor", "Hamza Malik"]);
    expect((await listMembers({ filter: "expired" }, TODAY)).rows.map((r) => r.name)).toEqual(["Bilal Ahmed"]);
    expect((await listMembers({ filter: "inactive" }, TODAY)).rows.map((r) => r.name)).toEqual(["Zainab Ali"]);
    expect((await listMembers({ filter: "dues" }, TODAY)).rows.map((r) => [r.name, r.dues])).toEqual([["Ayesha Noor", 500]]);
  });

  it("FR-MEM-3: newest member first", async () => {
    await seedMembers();
    expect((await listMembers({}, TODAY)).rows.map((r) => r.name)).toEqual([
      "Zainab Ali",
      "Bilal Ahmed",
      "Ayesha Noor",
      "Hamza Malik",
    ]);
  });

  it("FR-MEM-3: search matches name, phone digits and member code, ignoring case, spaces and dashes", async () => {
    const { hamza } = await seedMembers();
    const names = async (q: string) => (await listMembers({ q }, TODAY)).rows.map((r) => r.name);
    expect(await names("hamza")).toEqual(["Hamza Malik"]);
    expect(await names("HAMZA MAL")).toEqual(["Hamza Malik"]);
    expect(await names("hamzamalik")).toEqual(["Hamza Malik"]);
    expect(await names("0300-123")).toEqual(["Hamza Malik"]);
    expect(await names("+92 300 1234567")).toEqual(["Hamza Malik"]);
    expect(await names("7654321")).toEqual(["Ayesha Noor"]);
    expect(await names(hamza.memberCode.toLowerCase())).toEqual(["Hamza Malik"]);
    expect(await names(hamza.memberCode.replace("-", ""))).toEqual(["Hamza Malik"]);
    expect(await names("nobody here")).toEqual([]);
  });

  it("FR-MEM-3, FR-PAY-4: counts follow the search, and search combines with a filter", async () => {
    await seedMembers();
    const list = await listMembers({ q: "a", filter: "inactive" }, TODAY);
    expect(list.rows.map((r) => r.name)).toEqual(["Zainab Ali"]);
    const one = await listMembers({ q: "bilal" }, TODAY);
    expect(one.counts).toEqual({ all: 1, active: 0, expired: 1, inactive: 0, dues: 0, ending: 0 });
  });

  it("FR-MEM-3: pages hold 25 rows", async () => {
    const staff = await makeUser({ role: "Receptionist" });
    const plan = await makePlan();
    // Insert directly for speed: 27 members with a membership each.
    for (let i = 0; i < 27; i++) {
      const user = await prisma.user.create({
        data: { name: `Member ${i}`, phone: `0300555${String(i).padStart(4, "0")}`, role: "Member", passwordHash: "x" },
      });
      const m = await prisma.member.create({ data: { userId: user.id } });
      await prisma.membership.create({
        data: { memberId: m.id, planId: plan.id, priceAtPurchase: 0, startDate: new Date("2026-12-17"), endDate: new Date("2027-01-15") },
      });
    }
    void staff;
    const p1 = await listMembers({ page: 1 }, TODAY);
    const p2 = await listMembers({ page: 2 }, TODAY);
    expect([p1.rows.length, p2.rows.length, p1.pageCount, p1.total]).toEqual([PAGE_SIZE, 2, 2, 27]);
    expect(new Set([...p1.rows, ...p2.rows].map((r) => r.id)).size).toBe(27);
    expect((await listMembers({ page: 99 }, TODAY)).page).toBe(2);
  });

  it("FR-MEM-8, FR-USR-9: deactivating keeps the member, blocks login and ends sessions; reactivating restores", async () => {
    const { zainab, hamza } = await seedMembers();
    expect(await prisma.member.count()).toBe(4);

    const hamzaUser = await prisma.member.findUniqueOrThrow({ where: { id: hamza.memberId } });
    const token = await createSession(hamzaUser.userId);
    await setMemberActive(hamza.memberId, false);
    expect(await validateSession(token)).toBeNull();
    expect((await login("03001234567", hamza.oneTimePassword)).ok).toBe(false);
    expect(await prisma.member.count()).toBe(4);

    await setMemberActive(zainab.memberId, true);
    expect((await login("03451112223", zainab.oneTimePassword)).ok).toBe(true);
  });

  it("FR-MEM-5: only an active Trainer can be assigned; None removes the trainer", async () => {
    const { hamza } = await seedMembers();
    const trainer = await makeUser({ role: "Trainer" });
    const off = await makeUser({ role: "Trainer", isActive: false });
    const admin = await makeUser({ role: "Admin" });

    await assignTrainer(hamza.memberId, trainer.id);
    expect((await prisma.member.findUniqueOrThrow({ where: { id: hamza.memberId } })).trainerId).toBe(trainer.id);
    await expect(assignTrainer(hamza.memberId, off.id)).rejects.toThrow();
    await expect(assignTrainer(hamza.memberId, admin.id)).rejects.toThrow();
    await assignTrainer(hamza.memberId, null);
    expect((await prisma.member.findUniqueOrThrow({ where: { id: hamza.memberId } })).trainerId).toBeNull();
  });
});
