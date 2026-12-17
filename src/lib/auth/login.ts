import { prisma } from "@/lib/db";
import { burnPasswordCheck, verifyPassword } from "@/lib/password";
import { normaliseEmail, normalisePhone } from "@/lib/validation";
import { createSession } from "./session";
import type { Role } from "@/generated/prisma/enums";

/** The one message shown for every kind of login failure. */
export const LOGIN_ERROR = "The details you entered do not match an account.";
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export type LoginResult =
  | { ok: true; token: string; userId: number; role: Role; mustChangePassword: boolean }
  | { ok: false; error: string };

function findByIdentifier(identifier: string) {
  const value = identifier.trim();
  if (value.includes("@")) {
    return prisma.user.findUnique({ where: { email: normaliseEmail(value) } });
  }
  const phone = normalisePhone(value);
  if (!phone) return Promise.resolve(null);
  return prisma.user.findUnique({ where: { phone } });
}

/** Log in with an email address or a phone number, plus password. */
export async function login(
  identifier: string,
  password: string,
  now = new Date(),
): Promise<LoginResult> {
  const fail = { ok: false as const, error: LOGIN_ERROR };
  const user = await findByIdentifier(identifier);

  if (!user || !user.isActive || (user.lockedUntil && user.lockedUntil > now)) {
    await burnPasswordCheck(password);
    return fail;
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    // One atomic statement, so parallel attempts cannot lose a count.
    const lockUntil = new Date(now.getTime() + LOCK_MINUTES * 60_000);
    await prisma.$executeRaw`
      UPDATE users SET
        locked_until  = CASE WHEN failed_logins + 1 >= ${MAX_FAILED_LOGINS} THEN ${lockUntil} ELSE locked_until END,
        failed_logins = CASE WHEN failed_logins + 1 >= ${MAX_FAILED_LOGINS} THEN 0 ELSE failed_logins + 1 END
      WHERE id = ${user.id}`;
    return fail;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null },
  });
  const token = await createSession(user.id, now);
  return {
    ok: true,
    token,
    userId: user.id,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}
