import { z } from "zod";
import { prisma } from "@/lib/db";
import { parseRupees } from "@/lib/money";
import { Prisma } from "@/generated/prisma/client";

export class PlanRuleError extends Error {}

const nameSchema = z.string().trim().min(2, "Enter a plan name.").max(60, "Use at most 60 characters.");

function parseDays(value: unknown): number {
  const text = String(value ?? "").trim();
  const days = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    throw new PlanRuleError("Days must be a whole number from 1 to 3,650.");
  }
  return days;
}

function parsePrice(value: unknown): number {
  const price = parseRupees(value);
  if (price === null || price === "invalid" || price > 1_000_000) {
    throw new PlanRuleError("Price must be whole rupees from 0 to 1,000,000.");
  }
  return price;
}

async function assertNameFree(name: string, exceptId?: number) {
  const clash = await prisma.plan.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) },
  });
  if (clash) throw new PlanRuleError("A plan with this name already exists.");
}

export async function createPlan(input: { name: unknown; days: unknown; price: unknown }) {
  const name = nameSchema.safeParse(input.name);
  if (!name.success) throw new PlanRuleError(name.error.issues[0]!.message);
  const durationDays = parseDays(input.days);
  const pricePkr = parsePrice(input.price);
  await assertNameFree(name.data);
  try {
    return await prisma.plan.create({ data: { name: name.data, durationDays, pricePkr } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new PlanRuleError("A plan with this name already exists.");
    }
    throw e;
  }
}

/** A new price applies to later purchases only: memberships keep their saved price_at_purchase. */
export async function updatePlanPrice(planId: number, price: unknown) {
  const pricePkr = parsePrice(price);
  const result = await prisma.plan.updateMany({ where: { id: planId }, data: { pricePkr } });
  if (result.count === 0) throw new PlanRuleError("Plan not found.");
}

export async function setPlanActive(planId: number, isActive: boolean) {
  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan) throw new PlanRuleError("Plan not found.");
  await prisma.plan.update({ where: { id: planId }, data: { isActive } });
  return plan.name;
}

export type PlanCard = {
  id: number;
  name: string;
  durationDays: number;
  pricePkr: number;
  isActive: boolean;
  memberCount: number;
};

/** Plans with the number of members whose latest membership uses each plan. */
export async function listPlansWithCounts(): Promise<PlanCard[]> {
  const plans = await prisma.plan.findMany({ orderBy: [{ isActive: "desc" }, { durationDays: "asc" }, { name: "asc" }] });
  const counts = await prisma.$queryRaw<{ plan_id: number; n: number }[]>`
    SELECT plan_id, COUNT(*)::int AS n FROM (
      SELECT DISTINCT ON (member_id) member_id, plan_id
      FROM memberships ORDER BY member_id, end_date DESC, id DESC
    ) latest GROUP BY plan_id`;
  const byPlan = new Map(counts.map((c) => [c.plan_id, c.n]));
  return plans.map((p) => ({ ...p, memberCount: byPlan.get(p.id) ?? 0 }));
}

export function listActivePlans() {
  return prisma.plan.findMany({ where: { isActive: true }, orderBy: [{ durationDays: "asc" }, { name: "asc" }] });
}
