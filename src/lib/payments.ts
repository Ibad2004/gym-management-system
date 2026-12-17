import { prisma, type Tx } from "@/lib/db";
import { parseRupees } from "@/lib/money";
import { Prisma } from "@/generated/prisma/client";
import type { PaymentMethod } from "@/generated/prisma/enums";
import { MESSAGES, MemberRuleError } from "@/lib/members/register";

export const PAYMENT_MESSAGES = {
  amountAboveZero: "Enter an amount above 0.",
  amountTooHigh: "The amount cannot be more than the dues.",
  noMembership: "This member has no membership yet. Use Renew and pay.",
  reasonRequired: "Enter the reason for the reversal.",
  reversalOfReversal: "A reversal cannot be reversed.",
  alreadyReversed: "This payment has already been reversed.",
  adminOnly: "Only an Admin can reverse a payment.",
  notFound: "Payment not found.",
} as const;

export const METHOD_LABEL: Record<PaymentMethod, string> = { CASH: "Cash", BANK_TRANSFER: "Bank transfer" };

export type Receipt = {
  paymentId: number;
  receiptNo: string;
  paidAt: Date;
  recordedBy: string;
  memberId: number;
  memberName: string;
  memberCode: string;
  planName: string;
  price: number;
  amount: number;
  method: PaymentMethod;
  /** Dues of the membership right now (after this payment). */
  dues: number;
  reason: string | null;
  reversesReceiptNo: string | null;
  reversedByReceiptNo: string | null;
};

export function parseMethod(value: unknown): PaymentMethod {
  if (value !== "CASH" && value !== "BANK_TRANSFER") throw new MemberRuleError(MESSAGES.method);
  return value;
}

/** Sum of a membership's payments, reversals counted as negative. */
async function paidOn(db: Tx, membershipId: number): Promise<number> {
  const sum = await db.payment.aggregate({ where: { membershipId }, _sum: { amountPkr: true } });
  return sum._sum.amountPkr ?? 0;
}

/**
 * Locks and returns the member's latest membership, so two payments for the same member
 * are checked against the dues one after the other.
 */
export async function lockLatestMembership(db: Tx, memberId: number) {
  const rows = await db.$queryRaw<{ id: number }[]>`
    SELECT id FROM memberships WHERE member_id = ${memberId}
    ORDER BY end_date DESC, id DESC LIMIT 1 FOR UPDATE`;
  const id = rows[0]?.id;
  return id ? db.membership.findUniqueOrThrow({ where: { id }, include: { plan: true } }) : null;
}

/**
 * Records a payment against the member's latest membership. It must be above 0 and
 * not more than the dues. The receipt number comes from the database sequence.
 */
export async function recordPayment(
  actorId: number,
  memberId: number,
  input: { amount?: unknown; method?: unknown },
  now = new Date(),
): Promise<Receipt> {
  const amount = parseRupees(input.amount);
  if (amount === "invalid") throw new MemberRuleError(MESSAGES.amountInvalid);
  if (amount === null || amount <= 0) throw new MemberRuleError(PAYMENT_MESSAGES.amountAboveZero);
  const method = parseMethod(input.method);

  const paymentId = await prisma.$transaction(async (tx) => {
    const member = await tx.member.findUnique({ where: { id: memberId } });
    if (!member) throw new MemberRuleError("Member not found.");
    const membership = await lockLatestMembership(tx, memberId);
    if (!membership) throw new MemberRuleError(PAYMENT_MESSAGES.noMembership);
    const dues = membership.priceAtPurchase - (await paidOn(tx, membership.id));
    if (amount > dues) throw new MemberRuleError(PAYMENT_MESSAGES.amountTooHigh);
    const payment = await tx.payment.create({
      data: { membershipId: membership.id, recordedBy: actorId, amountPkr: amount, method, paidAt: now },
    });
    return payment.id;
  });
  return (await getReceipt(paymentId))!;
}

/**
 * Admin only. Adds a new payment of the negative amount on the same membership, with the
 * same method, its own receipt number and a reason. The original stays as it was.
 * An original is reversed at most once, and a reversal is never reversed.
 */
export async function reversePayment(actorId: number, paymentId: number, reason: unknown, now = new Date()): Promise<Receipt> {
  const why = String(reason ?? "").trim().slice(0, 200);
  if (!why) throw new MemberRuleError(PAYMENT_MESSAGES.reasonRequired);

  try {
    const reversalId = await prisma.$transaction(async (tx) => {
      const actor = await tx.user.findUnique({ where: { id: actorId } });
      if (!actor || actor.role !== "Admin" || !actor.isActive) throw new MemberRuleError(PAYMENT_MESSAGES.adminOnly);
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId} FOR UPDATE`;
      const original = await tx.payment.findUnique({ where: { id: paymentId }, include: { reversedBy: true } });
      if (!original) throw new MemberRuleError(PAYMENT_MESSAGES.notFound);
      if (original.reversesId !== null) throw new MemberRuleError(PAYMENT_MESSAGES.reversalOfReversal);
      if (original.reversedBy) throw new MemberRuleError(PAYMENT_MESSAGES.alreadyReversed);
      const reversal = await tx.payment.create({
        data: {
          membershipId: original.membershipId,
          recordedBy: actorId,
          amountPkr: -original.amountPkr,
          method: original.method,
          reversesId: original.id,
          reason: why,
          paidAt: now,
        },
      });
      return reversal.id;
    });
    return (await getReceipt(reversalId))!;
  } catch (e) {
    // Two Admins reversing the same payment at once: the unique index lets only one through.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new MemberRuleError(PAYMENT_MESSAGES.alreadyReversed);
    }
    throw e;
  }
}

export async function getReceipt(paymentId: number): Promise<Receipt | null> {
  const p = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      recorder: { select: { name: true } },
      reverses: { select: { receiptNo: true } },
      reversedBy: { select: { receiptNo: true } },
      membership: { include: { plan: true, member: { include: { user: { select: { name: true } } } }, payments: true } },
    },
  });
  if (!p) return null;
  const ms = p.membership;
  return {
    paymentId: p.id,
    receiptNo: p.receiptNo,
    paidAt: p.paidAt,
    recordedBy: p.recorder.name,
    memberId: ms.memberId,
    memberName: ms.member.user.name,
    memberCode: ms.member.memberCode,
    planName: ms.plan.name,
    price: ms.priceAtPurchase,
    amount: p.amountPkr,
    method: p.method,
    dues: ms.priceAtPurchase - ms.payments.reduce((s, x) => s + x.amountPkr, 0),
    reason: p.reason,
    reversesReceiptNo: p.reverses?.receiptNo ?? null,
    reversedByReceiptNo: p.reversedBy?.receiptNo ?? null,
  };
}
