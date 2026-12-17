import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { login } from "@/lib/auth/login";
import { SESSION_COOKIE, createSession, validateSession } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/guard";
import { setOwnPassword } from "@/lib/auth/password-change";
import { verifyPassword } from "@/lib/password";
import { createStaff } from "@/lib/users/staff";
import { cookieJar, redirectOf } from "../helpers/next-mocks";

describe("one-time password", () => {
  it("FR-AUTH-7, NFR-SEC-1: a new account gets a one-time password stored only as a hash, with must_change_password set", async () => {
    const { userId, oneTimePassword } = await createStaff({
      name: "Hina Khan",
      email: "hina@gym.test",
      role: "Receptionist",
    });
    expect(oneTimePassword.length).toBeGreaterThanOrEqual(12);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.mustChangePassword).toBe(true);
    expect(user.passwordHash).not.toContain(oneTimePassword);
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword(oneTimePassword, user.passwordHash)).toBe(true);
  });

  it("FR-AUTH-3: at first login the user must set a password before reaching any other page", async () => {
    const { oneTimePassword } = await createStaff({
      name: "Omar Shah",
      email: "omar@gym.test",
      role: "Trainer",
    });
    const result = await login("omar@gym.test", oneTimePassword);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mustChangePassword).toBe(true);
    cookieJar.set(SESSION_COOKIE, result.token);

    // Every area sends the user to /set-password first.
    for (const area of ["dashboard", "account"] as const) {
      expect(await redirectOf(() => requireUser(area))).toBe("/set-password");
    }
    // The set-password page itself is reachable.
    const session = await requireUser("account", { duringPasswordSetup: true });

    // Reusing the one-time password is refused.
    expect((await setOwnPassword(session.user.id, oneTimePassword, session.sessionId)).ok).toBe(false);

    const changed = await setOwnPassword(session.user.id, "my-own-password-1", session.sessionId);
    expect(changed).toEqual({ ok: true });
    expect(await redirectOf(() => requireUser("dashboard"))).toBeNull();

    // The one-time password no longer works; the new one does.
    expect((await login("omar@gym.test", oneTimePassword)).ok).toBe(false);
    const again = await login("omar@gym.test", "my-own-password-1");
    expect(again.ok && again.mustChangePassword).toBe(false);
  });

  it("FR-AUTH-3: setting the password ends the user's other sessions but keeps the current one", async () => {
    const { userId } = await createStaff({ name: "Asad", email: "asad@gym.test", role: "Trainer" });
    const current = await createSession(userId);
    const other = await createSession(userId);
    const session = (await validateSession(current))!;

    await setOwnPassword(userId, "another-pass-99", session.sessionId);
    expect(await validateSession(current)).not.toBeNull();
    expect(await validateSession(other)).toBeNull();
  });
});
