import { prisma } from "@/lib/db";
import { generateToken, sha256 } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { sendMail } from "@/lib/mail";
import { normaliseEmail } from "@/lib/validation";
import { endUserSessions } from "./session";

export const RESET_TOKEN_MINUTES = 30;
export const RESET_LINK_ERROR = "This reset link is not valid any more. Ask for a new one.";

function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Sends a reset link to an active account with this email.
 * Accounts without an email cannot use this. The caller always shows the
 * same message, so it is not revealed whether the address exists.
 */
export async function requestPasswordReset(email: string, now = new Date()): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: normaliseEmail(email) } });
  if (!user || !user.email || !user.isActive) return;

  const token = generateToken();
  await prisma.$transaction([
    // Only the newest link works.
    prisma.passwordToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.passwordToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(now.getTime() + RESET_TOKEN_MINUTES * 60_000),
      },
    }),
  ]);

  await sendMail({
    to: user.email,
    subject: "Reset your gym account password",
    text:
      `Hello ${user.name},\n\nUse this link to choose a new password. ` +
      `It works once and expires in ${RESET_TOKEN_MINUTES} minutes.\n\n` +
      `${appUrl()}/reset-password?token=${token}\n\n` +
      `If you did not ask for this, ignore this email.`,
  });
}

export type ResetResult = { ok: true } | { ok: false; error: string };

/** Uses a reset token once: sets the new password and ends every session of the user. */
export async function resetPassword(
  token: string,
  newPassword: string,
  now = new Date(),
): Promise<ResetResult> {
  const fail = { ok: false as const, error: RESET_LINK_ERROR };
  if (!token) return fail;
  const passwordHash = await hashPassword(newPassword);

  return prisma.$transaction(async (tx) => {
    const record = await tx.passwordToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.usedAt || record.expiresAt <= now) return fail;

    // Conditional update: if two requests race, only one can claim the token.
    const claimed = await tx.passwordToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return fail;

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, mustChangePassword: false, failedLogins: 0, lockedUntil: null },
    });
    await endUserSessions(record.userId, { tx });
    return { ok: true as const };
  });
}
