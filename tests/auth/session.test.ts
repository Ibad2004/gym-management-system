import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import {
  createSession,
  deleteSessionByToken,
  SESSION_IDLE_MINUTES,
  sessionCookieOptions,
  validateSession,
} from "@/lib/auth/session";
import { makeUser, minutesFrom } from "../helpers/factory";

describe("sessions", () => {
  it("FR-AUTH-5, NFR-SEC-1: issues a random 32-byte token and stores only its SHA-256 hash", async () => {
    const user = await makeUser();
    const token = await createSession(user.id);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);

    const rows = await prisma.session.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(sha256(token));
    expect(rows[0].tokenHash).not.toContain(token);

    const other = await createSession(user.id);
    expect(other).not.toBe(token);
  });

  it("FR-AUTH-5, NFR-SEC-1: session cookie is httpOnly, SameSite=Lax, and Secure only in production", () => {
    const env = process.env as Record<string, string | undefined>;
    const original = env.NODE_ENV;
    try {
      expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, sameSite: "lax", secure: false, path: "/" });
      env.NODE_ENV = "production";
      expect(sessionCookieOptions().secure).toBe(true);
    } finally {
      env.NODE_ENV = original;
    }
  });

  it("FR-AUTH-5, NFR-SEC-1: every request is checked against the database; unknown or removed tokens fail", async () => {
    const user = await makeUser();
    const token = await createSession(user.id);
    expect((await validateSession(token))?.user.id).toBe(user.id);
    expect(await validateSession("made-up-token")).toBeNull();
    expect(await validateSession(undefined)).toBeNull();

    await deleteSessionByToken(token);
    expect(await validateSession(token)).toBeNull();
  });

  it("FR-AUTH-5: a session idle for 60 minutes expires and is removed", async () => {
    const user = await makeUser();
    const t0 = new Date("2026-12-17T10:00:00Z");
    const token = await createSession(user.id, t0);

    expect(await validateSession(token, minutesFrom(t0, SESSION_IDLE_MINUTES))).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("FR-AUTH-5: activity slides the 60-minute window forward", async () => {
    const user = await makeUser();
    const t0 = new Date("2026-12-17T10:00:00Z");
    const token = await createSession(user.id, t0);

    expect(await validateSession(token, minutesFrom(t0, 59))).not.toBeNull();
    expect(await validateSession(token, minutesFrom(t0, 118))).not.toBeNull();
    // 60 minutes after the last activity it is gone.
    expect(await validateSession(token, minutesFrom(t0, 178))).toBeNull();
  });

  it("FR-USR-3, FR-USR-9: a session of a deactivated user is refused even if it was not removed", async () => {
    const user = await makeUser();
    const token = await createSession(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    expect(await validateSession(token)).toBeNull();
  });
});
