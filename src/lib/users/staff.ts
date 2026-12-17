import { prisma, type Tx } from "@/lib/db";
import { generateOneTimePassword } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { endUserSessions } from "@/lib/auth/session";
import { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";

export class UserRuleError extends Error {}

export const LAST_ADMIN_ERROR =
  "This is the last active Admin. Make someone else an Admin first.";

/**
 * Locks every active Admin row and the target row, in that order, for the rest
 * of the transaction. Two Admins trying to remove each other at the same
 * time are therefore handled one after the other, never both.
 */
async function lockAdminsAndTarget(tx: Tx, userId: number) {
  await tx.$queryRaw`SELECT id FROM users WHERE role = 'Admin' AND is_active = true ORDER BY id FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  const target = await tx.user.findUnique({ where: { id: userId } });
  if (!target) throw new UserRuleError("Account not found.");
  return target;
}

async function assertNotLastAdmin(tx: Tx, userId: number) {
  const others = await tx.user.count({
    where: { role: "Admin", isActive: true, id: { not: userId } },
  });
  if (others === 0) throw new UserRuleError(LAST_ADMIN_ERROR);
}

export type CreatedAccount = { userId: number; oneTimePassword: string };

/** Creates a staff account with a one-time password that is returned once and stored only as a hash. */
export async function createStaff(input: {
  name: string;
  email: string;
  role: Role;
}): Promise<CreatedAccount> {
  const oneTimePassword = generateOneTimePassword();
  try {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        passwordHash: await hashPassword(oneTimePassword),
        mustChangePassword: true,
      },
    });
    return { userId: user.id, oneTimePassword };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new UserRuleError("An account with this email already exists.");
    }
    throw e;
  }
}

/** Changes a role, records it in RoleChange and ends the person's sessions at once. */
export async function changeRole(actorId: number, userId: number, newRole: Role): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const target = await lockAdminsAndTarget(tx, userId);
    if (target.role === newRole) return;
    if (target.role === "Admin" && target.isActive) await assertNotLastAdmin(tx, userId);

    await tx.user.update({ where: { id: userId }, data: { role: newRole } });
    await tx.roleChange.create({
      data: { userId, changedBy: actorId, oldRole: target.role, newRole },
    });
    await endUserSessions(userId, { tx });
  });
}

/** Deactivates an account and ends its sessions at once. */
export async function deactivateUser(userId: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const target = await lockAdminsAndTarget(tx, userId);
    if (!target.isActive) return;
    if (target.role === "Admin") await assertNotLastAdmin(tx, userId);

    await tx.user.update({ where: { id: userId }, data: { isActive: false } });
    await endUserSessions(userId, { tx });
  });
}

export async function reactivateUser(userId: number): Promise<void> {
  const result = await prisma.user.updateMany({
    where: { id: userId },
    data: { isActive: true, failedLogins: 0, lockedUntil: null },
  });
  if (result.count === 0) throw new UserRuleError("Account not found.");
}
