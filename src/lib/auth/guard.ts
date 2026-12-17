import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, validateSession, type CurrentSession } from "./session";
import { canAccess, type Area } from "./permissions";

/** Reads the cookie and checks the session in the database (once per request). */
export const getCurrentSession = cache(async (): Promise<CurrentSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validateSession(token);
});

/**
 * Every protected page and server action starts with this.
 * No session: to /login. One-time password not replaced yet: to /set-password.
 * Role not allowed for the area: to /not-allowed.
 */
export async function requireUser(
  area: Area,
  opts: { duringPasswordSetup?: boolean } = {},
): Promise<CurrentSession> {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.user.mustChangePassword && !opts.duringPasswordSetup) redirect("/set-password");
  if (!canAccess(session.user.role, area)) redirect("/not-allowed");
  return session;
}
