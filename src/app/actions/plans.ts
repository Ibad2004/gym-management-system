"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { PlanRuleError, createPlan, setPlanActive, updatePlanPrice } from "@/lib/plans";
import { userIdSchema } from "@/lib/validation";

export type PlanFormState = { error?: string; message?: string; at?: number } | undefined;

async function run(work: () => Promise<string>): Promise<PlanFormState> {
  try {
    const message = await work();
    revalidatePath("/plans");
    return { message, at: Date.now() };
  } catch (e) {
    if (e instanceof PlanRuleError) return { error: e.message, at: Date.now() };
    throw e;
  }
}

function planId(form: FormData): number {
  const id = userIdSchema.safeParse(form.get("planId"));
  if (!id.success) throw new PlanRuleError("Plan not found.");
  return id.data;
}

export async function createPlanAction(_prev: PlanFormState, form: FormData): Promise<PlanFormState> {
  await requireUser("plans");
  return run(async () => {
    await createPlan({ name: form.get("name"), days: form.get("days"), price: form.get("price") });
    return "Plan saved";
  });
}

export async function updatePlanPriceAction(_prev: PlanFormState, form: FormData): Promise<PlanFormState> {
  await requireUser("plans");
  return run(async () => {
    await updatePlanPrice(planId(form), form.get("price"));
    return "A new price applies to later purchases only.";
  });
}

export async function setPlanActiveAction(_prev: PlanFormState, form: FormData): Promise<PlanFormState> {
  await requireUser("plans");
  return run(async () => {
    const active = form.get("active") === "true";
    const name = await setPlanActive(planId(form), active);
    return active ? `${name} reactivated.` : `${name} deactivated. Old memberships keep their history.`;
  });
}
