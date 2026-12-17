import { prisma } from "@/lib/db";
import { generateOneTimePassword } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { endUserSessions } from "@/lib/auth/session";
import { Prisma } from "@/generated/prisma/client";
import {
  MemberRuleError,
  checkTrainer,
  emailTakenMessage,
  emergencyContactOf,
  memberName,
  memberPhone,
  optionalEmail,
  phoneTakenMessage,
  trainerIdOf,
} from "./register";

export type MemberDetailsInput = {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  emergencyContact?: unknown;
  trainerId?: unknown;
};

/**
 * Changes name, phone, email, emergency contact and trainer, with the same checks as
 * registration. The member ID, memberships and payments never change here, and the
 * member's sessions stay valid. A new phone becomes the member's login straight away.
 */
export async function updateMemberDetails(memberId: number, input: MemberDetailsInput): Promise<void> {
  const name = memberName(input.name);
  const phone = memberPhone(input.phone);
  const email = optionalEmail(input.email);
  const emergencyContact = emergencyContactOf(input.emergencyContact);
  const trainerId = trainerIdOf(input.trainerId);

  try {
    await prisma.$transaction(async (tx) => {
      const member = await tx.member.findUnique({ where: { id: memberId } });
      if (!member) throw new MemberRuleError("Member not found.");
      await checkTrainer(tx, trainerId);
      const phoneTaken = await phoneTakenMessage(tx, phone, member.userId);
      if (phoneTaken) throw new MemberRuleError(phoneTaken);
      const emailTaken = email ? await emailTakenMessage(tx, email, member.userId) : null;
      if (emailTaken) throw new MemberRuleError(emailTaken);

      await tx.user.update({ where: { id: member.userId }, data: { name, phone, email } });
      await tx.member.update({ where: { id: memberId }, data: { emergencyContact, trainerId } });
    });
  } catch (e) {
    // Someone else took the phone or email at the same moment: the unique index decides.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const member = await prisma.member.findUnique({ where: { id: memberId } });
      const taken =
        (await phoneTakenMessage(prisma, phone, member?.userId)) ??
        (email ? await emailTakenMessage(prisma, email, member?.userId) : null);
      throw new MemberRuleError(taken ?? "This phone number or email is already in use.");
    }
    throw e;
  }
}

export const HAS_EMAIL_MESSAGE =
  "This member has an email address. They can reset their password with Forgot your password on the login page.";

/**
 * For a member without email: a new one-time password replaces the old password.
 * Only its hash is stored, the member must set their own at the next login,
 * and every session of the member ends at once.
 */
export async function issueMemberOneTimePassword(memberId: number): Promise<{ name: string; oneTimePassword: string }> {
  const oneTimePassword = generateOneTimePassword();
  const passwordHash = await hashPassword(oneTimePassword);
  return prisma.$transaction(async (tx) => {
    const member = await tx.member.findUnique({ where: { id: memberId }, include: { user: true } });
    if (!member) throw new MemberRuleError("Member not found.");
    if (member.user.email) throw new MemberRuleError(HAS_EMAIL_MESSAGE);
    await tx.user.update({
      where: { id: member.userId },
      data: { passwordHash, mustChangePassword: true, failedLogins: 0, lockedUntil: null },
    });
    await endUserSessions(member.userId, { tx });
    return { name: member.user.name, oneTimePassword };
  });
}
