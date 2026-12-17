import { prisma, type Tx } from "@/lib/db";
import { generateToken, sha256 } from "@/lib/crypto";
import type { Role } from "@/generated/prisma/enums";

export const SESSION_COOKIE = "gym_session";
export const SESSION_IDLE_MINUTES = 60;
const IDLE_MS = SESSION_IDLE_MINUTES * 60_000;

export type SessionUser = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  mustChangePassword: boolean;
};

export type CurrentSession = { sessionId: number; user: SessionUser };

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

/** Creates a session and returns the raw token for the cookie. Only the SHA-256 hash is stored. */
export async function createSession(userId: number, now = new Date()): Promise<string> {
  const token = generateToken();
  await prisma.session.create({
    data: { userId, tokenHash: sha256(token), lastSeenAt: now },
  });
  return token;
}

/**
 * Checks the session against the database on every request.
 * Sessions idle for 60 minutes or belonging to inactive users are removed.
 * A valid session has its last-seen time moved forward (sliding expiry).
 */
export async function validateSession(
  token: string | undefined,
  now = new Date(),
): Promise<CurrentSession | null> {
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!session) return null;

  const idleFor = now.getTime() - session.lastSeenAt.getTime();
  if (idleFor >= IDLE_MS || !session.user.isActive) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });

  const u = session.user;
  return {
    sessionId: session.id,
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      mustChangePassword: u.mustChangePassword,
    },
  };
}

export async function deleteSessionByToken(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

/** Ends every session of a user, optionally keeping one (the one making the change). */
export async function endUserSessions(
  userId: number,
  opts: { tx?: Tx; exceptSessionId?: number } = {},
): Promise<void> {
  const db = opts.tx ?? prisma;
  await db.session.deleteMany({
    where: {
      userId,
      ...(opts.exceptSessionId ? { id: { not: opts.exceptSessionId } } : {}),
    },
  });
}
