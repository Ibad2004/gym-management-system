import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { LOCK_MINUTES, LOGIN_ERROR, MAX_FAILED_LOGINS, login } from "@/lib/auth/login";
import { makeUser, minutesFrom, PASSWORD } from "../helpers/factory";

describe("login", () => {
  it("FR-AUTH-1: logs in with email and password and creates a session", async () => {
    const user = await makeUser({ email: "sara@gym.test" });
    const result = await login("  Sara@Gym.test ", PASSWORD);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.userId).toBe(user.id);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);
  });

  it("FR-AUTH-1: logs in with phone number and password, in any common format", async () => {
    const user = await makeUser({ email: null, phone: "03001234567" });
    for (const phone of ["03001234567", "+92 300 1234567", "0300-123-4567"]) {
      const result = await login(phone, PASSWORD);
      expect(result.ok, phone).toBe(true);
      if (result.ok) expect(result.userId).toBe(user.id);
    }
  });

  it("FR-AUTH-1, NFR-SEC-2: returns the same generic error for every kind of failure", async () => {
    await makeUser({ email: "a@gym.test" });
    await makeUser({ email: "off@gym.test", isActive: false });
    const locked = await makeUser({ email: "locked@gym.test" });
    await prisma.user.update({
      where: { id: locked.id },
      data: { lockedUntil: minutesFrom(new Date(), 10) },
    });

    const attempts = [
      login("a@gym.test", "wrong-password"),
      login("nobody@gym.test", PASSWORD),
      login("03009999999", PASSWORD),
      login("off@gym.test", PASSWORD),
      login("locked@gym.test", PASSWORD),
    ];
    for (const result of await Promise.all(attempts)) {
      expect(result).toEqual({ ok: false, error: LOGIN_ERROR });
    }
    expect(await prisma.session.count()).toBe(0);
  });

  it("FR-AUTH-6: locks the account for 15 minutes after 5 failed logins", async () => {
    const user = await makeUser({ email: "lock@gym.test" });
    const t0 = new Date("2026-12-17T10:00:00Z");

    for (let i = 0; i < MAX_FAILED_LOGINS - 1; i++) {
      await login("lock@gym.test", "wrong-password", t0);
    }
    let row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.failedLogins).toBe(4);
    expect(row.lockedUntil).toBeNull();

    await login("lock@gym.test", "wrong-password", t0);
    row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.lockedUntil?.getTime()).toBe(minutesFrom(t0, LOCK_MINUTES).getTime());

    // Correct password is refused while locked.
    const during = await login("lock@gym.test", PASSWORD, minutesFrom(t0, LOCK_MINUTES - 1));
    expect(during).toEqual({ ok: false, error: LOGIN_ERROR });

    // After 15 minutes the correct password works again and the counter is cleared.
    const after = await login("lock@gym.test", PASSWORD, minutesFrom(t0, LOCK_MINUTES));
    expect(after.ok).toBe(true);
    row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.failedLogins).toBe(0);
    expect(row.lockedUntil).toBeNull();
  });

  it("FR-AUTH-6: a successful login resets the failed-login counter", async () => {
    const user = await makeUser({ email: "reset@gym.test" });
    await login("reset@gym.test", "wrong-password");
    await login("reset@gym.test", "wrong-password");
    expect((await login("reset@gym.test", PASSWORD)).ok).toBe(true);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.failedLogins).toBe(0);
  });
});
