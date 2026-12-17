import { prisma } from "@/lib/db";
import { endUserSessions } from "@/lib/auth/session";
import { MemberRuleError, MESSAGES } from "./register";

/**
 * Deactivating never deletes anything: the member stays in the list as Inactive,
 * cannot log in, and any open session ends at once.
 */
export async function setMemberActive(memberId: number, isActive: boolean): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const member = await tx.member.findUnique({ where: { id: memberId } });
    if (!member) throw new MemberRuleError("Member not found.");
    await tx.member.update({ where: { id: memberId }, data: { isActive } });
    await tx.user.update({
      where: { id: member.userId },
      data: isActive ? { isActive: true, failedLogins: 0, lockedUntil: null } : { isActive: false },
    });
    if (!isActive) await endUserSessions(member.userId, { tx });
  });
}

/** Assigns an active Trainer, or removes the trainer when trainerId is null. */
export async function assignTrainer(memberId: number, trainerId: number | null): Promise<void> {
  if (trainerId !== null) {
    const trainer = await prisma.user.findUnique({ where: { id: trainerId } });
    if (!trainer || trainer.role !== "Trainer" || !trainer.isActive) throw new MemberRuleError(MESSAGES.trainer);
  }
  const result = await prisma.member.updateMany({ where: { id: memberId }, data: { trainerId } });
  if (result.count === 0) throw new MemberRuleError("Member not found.");
}
