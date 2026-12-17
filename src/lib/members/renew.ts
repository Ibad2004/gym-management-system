import { prisma } from "@/lib/db";
import { fromDbDate, todayInKarachi, toDbDate } from "@/lib/dates";
import { parseRupees } from "@/lib/money";
import { getReceipt, parseMethod, type Receipt } from "@/lib/payments";
import { MESSAGES, MemberRuleError } from "./register";
import { renewalPeriod } from "./period";

export const RENEW_MESSAGES = {
  amountEmpty: "Enter the amount paid, or 0.",
  amountTooHigh: "The amount cannot be more than the price.",
  inactive: "This member is deactivated. Reactivate them first.",
} as const;

export { renewalPeriod };

export type Renewed = {
  memberId: number;
  planName: string;
  price: number;
  start: string;
  end: string;
  amountPaid: number;
  dues: number;
  /** null when 0 was paid: no payment row and no receipt, as at registration. */
  receipt: Receipt | null;
};

/**
 * Renews in one transaction: a NEW membership row (the old one stays as history) with the
 * plan price saved at this moment, and its payment when the amount is above 0.
 */
export async function renewMembership(
  actorId: number,
  memberId: number,
  input: { planId?: unknown; amount?: unknown; method?: unknown },
  now = new Date(),
): Promise<Renewed> {
  const planId = Number(String(input.planId ?? ""));
  if (!Number.isInteger(planId) || planId <= 0) throw new MemberRuleError(MESSAGES.plan);
  const amount = parseRupees(input.amount);
  if (amount === null) throw new MemberRuleError(RENEW_MESSAGES.amountEmpty);
  if (amount === "invalid") throw new MemberRuleError(MESSAGES.amountInvalid);
  const method = parseMethod(input.method);
  const today = todayInKarachi(now);

  const result = await prisma.$transaction(async (tx) => {
    // Lock the member so two renewals of the same member run one after the other.
    const locked = await tx.$queryRaw<{ id: number; is_active: boolean }[]>`
      SELECT id, is_active FROM members WHERE id = ${memberId} FOR UPDATE`;
    if (!locked[0]) throw new MemberRuleError("Member not found.");
    if (!locked[0].is_active) throw new MemberRuleError(RENEW_MESSAGES.inactive);

    await tx.$queryRaw`SELECT id FROM plans WHERE id = ${planId} FOR SHARE`;
    const plan = await tx.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) throw new MemberRuleError(MESSAGES.plan);
    if (amount > plan.pricePkr) throw new MemberRuleError(RENEW_MESSAGES.amountTooHigh);

    const latest = await tx.membership.findFirst({ where: { memberId }, orderBy: [{ endDate: "desc" }, { id: "desc" }] });
    const period = renewalPeriod(latest ? fromDbDate(latest.endDate) : null, today, plan.durationDays);
    const membership = await tx.membership.create({
      data: {
        memberId,
        planId: plan.id,
        priceAtPurchase: plan.pricePkr,
        startDate: toDbDate(period.start),
        endDate: toDbDate(period.end),
      },
    });
    const payment =
      amount > 0
        ? await tx.payment.create({
            data: { membershipId: membership.id, recordedBy: actorId, amountPkr: amount, method, paidAt: now },
          })
        : null;
    return { plan, period, paymentId: payment?.id ?? null };
  });

  return {
    memberId,
    planName: result.plan.name,
    price: result.plan.pricePkr,
    start: result.period.start,
    end: result.period.end,
    amountPaid: amount,
    dues: result.plan.pricePkr - amount,
    receipt: result.paymentId ? await getReceipt(result.paymentId) : null,
  };
}
