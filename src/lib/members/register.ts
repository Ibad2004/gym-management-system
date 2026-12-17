import { z } from "zod";
import { prisma, type Tx } from "@/lib/db";
import { generateOneTimePassword } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { addDays, todayInKarachi, toDbDate } from "@/lib/dates";
import { parseRupees } from "@/lib/money";
import { normaliseEmail, normalisePhone } from "@/lib/validation";
import { Prisma } from "@/generated/prisma/client";
import type { PaymentMethod } from "@/generated/prisma/enums";

export class MemberRuleError extends Error {}

export const MESSAGES = {
  name: "Enter the full name.",
  phone: "Enter a valid phone number, at least 10 digits.",
  email: "Enter a valid email address, or leave it empty.",
  plan: "Choose an active plan.",
  amountEmpty: "Enter the amount paid, or 0.",
  amountInvalid: "Enter the amount in whole rupees.",
  amountTooHigh: "The amount cannot be more than the plan price.",
  method: "Choose Cash or Bank transfer.",
  trainer: "Choose an active trainer, or None.",
} as const;

export type RegisterInput = {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  emergencyContact?: unknown;
  planId?: unknown;
  trainerId?: unknown;
  amount?: unknown;
  method?: unknown;
};

export type Registered = {
  memberId: number;
  memberCode: string;
  name: string;
  planName: string;
  endDate: string;
  receiptNo: string | null;
  amountPaid: number;
  dues: number;
  oneTimePassword: string;
};

type Checked = {
  name: string;
  phone: string;
  email: string | null;
  emergencyContact: string | null;
  planId: number;
  trainerId: number | null;
  amount: number;
  method: PaymentMethod;
};

function fail(message: string): never {
  throw new MemberRuleError(message);
}

/** Phone numbers must be at least 10 digits; stored in one format so "+92 300..." and "0300..." match. */
export function memberPhone(value: unknown): string {
  const phone = normalisePhone(String(value ?? ""));
  if (phone.length < 10 || phone.length > 15) fail(MESSAGES.phone);
  return phone;
}

function optionalId(value: unknown): number | null {
  const text = String(value ?? "").trim();
  if (text === "" || text === "none") return null;
  return /^\d+$/.test(text) ? Number(text) : NaN;
}

export function memberName(value: unknown): string {
  const name = String(value ?? "").trim();
  if (name.length < 2 || name.length > 100) fail(MESSAGES.name);
  return name;
}

/** Email is optional; when given it must be valid. Stored in lower case. */
export function optionalEmail(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const parsed = z.email().safeParse(text);
  if (!parsed.success) fail(MESSAGES.email);
  return normaliseEmail(parsed.data);
}

export function emergencyContactOf(value: unknown): string | null {
  return String(value ?? "").trim().slice(0, 120) || null;
}

/** Validates the trainer choice: an active Trainer, or none. */
export async function checkTrainer(db: Tx | typeof prisma, trainerId: number | null): Promise<void> {
  if (trainerId === null) return;
  const trainer = await db.user.findUnique({ where: { id: trainerId } });
  if (!trainer || trainer.role !== "Trainer" || !trainer.isActive) fail(MESSAGES.trainer);
}

export function trainerIdOf(value: unknown): number | null {
  const id = optionalId(value);
  if (Number.isNaN(id)) fail(MESSAGES.trainer);
  return id;
}

function check(input: RegisterInput): Omit<Checked, "amount"> & { amount: number | null | "invalid" } {
  const name = memberName(input.name);
  const phone = memberPhone(input.phone);
  const email = optionalEmail(input.email);
  const emergencyContact = emergencyContactOf(input.emergencyContact);

  const planId = optionalId(input.planId);
  if (planId === null || Number.isNaN(planId)) fail(MESSAGES.plan);

  const trainerId = trainerIdOf(input.trainerId);

  const method = input.method;
  if (method !== "CASH" && method !== "BANK_TRANSFER") fail(MESSAGES.method);

  return { name, phone, email, emergencyContact, planId, trainerId, method, amount: parseRupees(input.amount) };
}

type Owner = { id: number; name: string; role: string; member: { memberCode: string } | null } | null;

/** "NAME (GYM-0001)" for a member, "NAME (Role)" for staff, who have no member code. */
function ownerTag(owner: NonNullable<Owner>): string {
  return `${owner.name} (${owner.member ? owner.member.memberCode : owner.role})`;
}

/** Phones are stored as digits only, so spaces, dashes and +92 never make a second copy. */
export async function phoneTakenMessage(db: Tx | typeof prisma, phone: string, exceptUserId?: number): Promise<string | null> {
  const owner: Owner = await db.user.findUnique({ where: { phone }, include: { member: true } });
  if (!owner || owner.id === exceptUserId) return null;
  return `This phone number is already used by ${ownerTag(owner)}.`;
}

export async function emailTakenMessage(db: Tx | typeof prisma, email: string, exceptUserId?: number): Promise<string | null> {
  const owner: Owner = await db.user.findUnique({ where: { email }, include: { member: true } });
  if (!owner || owner.id === exceptUserId) return null;
  return `This email is already used by ${ownerTag(owner)}.`;
}

/**
 * Registers a member in one transaction: user (role Member, one-time password),
 * member, first membership and the first payment. If any step fails nothing is saved.
 * A first payment of 0 creates no payment row (no receipt for nothing paid).
 */
export async function registerMember(actorId: number, input: RegisterInput, now = new Date()): Promise<Registered> {
  const data = check(input);
  const oneTimePassword = generateOneTimePassword();
  const passwordHash = await hashPassword(oneTimePassword);
  const today = todayInKarachi(now);

  try {
    return await prisma.$transaction(async (tx) => {
      // Lock the plan row so it cannot be deactivated or repriced halfway through.
      await tx.$queryRaw`SELECT id FROM plans WHERE id = ${data.planId} FOR SHARE`;
      const plan = await tx.plan.findUnique({ where: { id: data.planId } });
      if (!plan || !plan.isActive) fail(MESSAGES.plan);

      if (data.amount === null) fail(MESSAGES.amountEmpty);
      if (data.amount === "invalid") fail(MESSAGES.amountInvalid);
      if (data.amount > plan.pricePkr) fail(MESSAGES.amountTooHigh);
      const amount = data.amount;

      await checkTrainer(tx, data.trainerId);

      const taken = await phoneTakenMessage(tx, data.phone);
      if (taken) fail(taken);
      if (data.email) {
        const emailTaken = await emailTakenMessage(tx, data.email);
        if (emailTaken) fail(emailTaken);
      }

      const user = await tx.user.create({
        data: {
          name: data.name,
          phone: data.phone,
          email: data.email,
          role: "Member",
          passwordHash,
          mustChangePassword: true,
        },
      });
      const member = await tx.member.create({
        data: { userId: user.id, trainerId: data.trainerId, emergencyContact: data.emergencyContact },
      });
      const endDate = addDays(today, plan.durationDays - 1);
      const membership = await tx.membership.create({
        data: {
          memberId: member.id,
          planId: plan.id,
          priceAtPurchase: plan.pricePkr,
          startDate: toDbDate(today),
          endDate: toDbDate(endDate),
        },
      });
      const payment =
        amount > 0
          ? await tx.payment.create({
              data: { membershipId: membership.id, recordedBy: actorId, amountPkr: amount, method: data.method, paidAt: now },
            })
          : null;

      return {
        memberId: member.id,
        memberCode: member.memberCode,
        name: user.name,
        planName: plan.name,
        endDate,
        receiptNo: payment?.receiptNo ?? null,
        amountPaid: amount,
        dues: plan.pricePkr - amount,
        oneTimePassword,
      };
    });
  } catch (e) {
    // Two people registering the same phone at the same moment: the unique index decides.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const taken = await phoneTakenMessage(prisma, data.phone);
      if (taken) throw new MemberRuleError(taken);
      const emailTaken = data.email ? await emailTakenMessage(prisma, data.email) : null;
      throw new MemberRuleError(emailTaken ?? "This email is already in use.");
    }
    throw e;
  }
}
