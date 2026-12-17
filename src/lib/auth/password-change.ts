import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { endUserSessions } from "./session";

export type ChangeResult = { ok: true } | { ok: false; error: string };

/**
 * First login: the user replaces the one-time password with their own.
 * Other sessions of the user are ended; the current one stays.
 */
export async function setOwnPassword(
  userId: number,
  newPassword: string,
  currentSessionId: number,
): Promise<ChangeResult> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false, error: "Account not found." };
  if (await verifyPassword(newPassword, user.passwordHash)) {
    return { ok: false, error: "Choose a password different from the one-time password." };
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
  });
  await endUserSessions(userId, { exceptSessionId: currentSessionId });
  return { ok: true };
}

/** Change password from the account page; the current password is required. */
export async function changeOwnPassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
  currentSessionId: number,
): Promise<ChangeResult> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, error: "Your current password is not correct." };
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
  });
  await endUserSessions(userId, { exceptSessionId: currentSessionId });
  return { ok: true };
}
