import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { PlanRuleError, createPlan, listPlansWithCounts, setPlanActive, updatePlanPrice } from "@/lib/plans";
import { MESSAGES, registerMember } from "@/lib/members/register";
import { makePlan, makeUser, NOW } from "../helpers/factory";

let phoneN = 0;
async function register(planId: number, extra: Record<string, unknown> = {}) {
  const staff = await makeUser({ role: "Receptionist" });
  phoneN += 1;
  return registerMember(
    staff.id,
    { name: "Ali Raza", phone: `0300${String(1000000 + phoneN)}`, planId, amount: "0", method: "CASH", ...extra },
    NOW,
  );
}

describe("plans", () => {
  it("FR-PLN-1: creates a plan with name, days and whole-rupee price", async () => {
    const plan = await createPlan({ name: " Monthly ", days: "30", price: "3,000" });
    expect(plan).toMatchObject({ name: "Monthly", durationDays: 30, pricePkr: 3000, isActive: true });
  });

  it("FR-PLN-1: refuses a duplicate name in any letter case", async () => {
    await createPlan({ name: "Monthly", days: 30, price: 3000 });
    await expect(createPlan({ name: "monthly", days: 30, price: 2000 })).rejects.toThrow("A plan with this name already exists.");
  });

  it("FR-PLN-1, NFR-SEC-3: validates days 1 to 3,650 and price 0 to 1,000,000 whole rupees", async () => {
    const bad: [unknown, unknown][] = [
      [0, 100],
      [3651, 100],
      ["1.5", 100],
      ["", 100],
      [30, -1],
      [30, "1000001"],
      [30, "99.5"],
      [30, ""],
    ];
    for (const [days, price] of bad) {
      await expect(createPlan({ name: `X${String(days)}${String(price)}`, days, price }), `${days}/${price}`).rejects.toThrow(
        PlanRuleError,
      );
    }
    await expect(createPlan({ name: "Free trial", days: 1, price: 0 })).resolves.toMatchObject({ pricePkr: 0 });
    await expect(createPlan({ name: "Decade", days: 3650, price: 1_000_000 })).resolves.toMatchObject({ durationDays: 3650 });
    await expect(createPlan({ name: "", days: 30, price: 100 })).rejects.toThrow(PlanRuleError);
  });

  it("FR-PLN-2, NFR-SEC-3: editing a price validates the new price", async () => {
    const plan = await makePlan({ price: 3000 });
    await expect(updatePlanPrice(plan.id, "abc")).rejects.toThrow(PlanRuleError);
    await expect(updatePlanPrice(plan.id, 2_000_000)).rejects.toThrow(PlanRuleError);
    expect((await prisma.plan.findUniqueOrThrow({ where: { id: plan.id } })).pricePkr).toBe(3000);
  });

  it("FR-PLN-2, FR-PAY-5: a price change applies to later purchases only; old memberships keep their price", async () => {
    const plan = await makePlan({ price: 3000 });
    const first = await register(plan.id);
    await updatePlanPrice(plan.id, "3,500");
    const second = await register(plan.id);

    const prices = await prisma.membership.findMany({ orderBy: { id: "asc" }, select: { memberId: true, priceAtPurchase: true } });
    expect(prices).toEqual([
      { memberId: first.memberId, priceAtPurchase: 3000 },
      { memberId: second.memberId, priceAtPurchase: 3500 },
    ]);
    expect(first.dues).toBe(3000);
  });

  it("FR-PLN-3: an inactive plan cannot be chosen at registration; reactivating allows it again", async () => {
    const plan = await makePlan({ name: "Student monthly", isActive: false });
    await expect(register(plan.id)).rejects.toThrow(MESSAGES.plan);
    expect(await prisma.member.count()).toBe(0);

    expect(await setPlanActive(plan.id, true)).toBe("Student monthly");
    await expect(register(plan.id)).resolves.toMatchObject({ planName: "Student monthly" });

    await setPlanActive(plan.id, false);
    expect((await prisma.plan.findUniqueOrThrow({ where: { id: plan.id } })).isActive).toBe(false);
    // Deactivating keeps history.
    expect(await prisma.membership.count({ where: { planId: plan.id } })).toBe(1);
  });

  it("Extra: counts members whose latest membership uses each plan", async () => {
    const monthly = await makePlan({ name: "Monthly" });
    const yearly = await makePlan({ name: "Yearly", days: 365, price: 28000 });
    const a = await register(monthly.id);
    await register(monthly.id);
    await register(yearly.id);
    // Member a later moves to the yearly plan: only their latest membership counts.
    await prisma.membership.create({
      data: {
        memberId: a.memberId,
        planId: yearly.id,
        priceAtPurchase: 28000,
        startDate: new Date("2027-01-16T00:00:00Z"),
        endDate: new Date("2028-01-15T00:00:00Z"),
      },
    });
    const cards = await listPlansWithCounts();
    expect(Object.fromEntries(cards.map((c) => [c.name, c.memberCount]))).toEqual({ Monthly: 1, Yearly: 2 });
  });
});
