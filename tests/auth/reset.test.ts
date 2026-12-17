import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { login } from "@/lib/auth/login";
import { createSession, validateSession } from "@/lib/auth/session";
import { RESET_LINK_ERROR, RESET_TOKEN_MINUTES, requestPasswordReset, resetPassword } from "@/lib/auth/reset";
import { testOutbox } from "@/lib/mail";
import { makeUser, minutesFrom } from "../helpers/factory";

function tokenFromMail(): string {
  const match = testOutbox.at(-1)?.text.match(/reset-password\?token=([\w-]+)/);
  if (!match) throw new Error("No reset link in the mail");
  return match[1];
}

describe("forgot password", () => {
  it("FR-AUTH-4: sends a reset link by email to an account that has an email", async () => {
    await makeUser({ email: "zara@gym.test" });
    await requestPasswordReset("ZARA@gym.test");
    expect(testOutbox).toHaveLength(1);
    expect(testOutbox[0].to).toBe("zara@gym.test");
    expect(tokenFromMail()).toBeTruthy();
  });

  it("FR-AUTH-4: does nothing for accounts without an email, unknown addresses or inactive accounts", async () => {
    await makeUser({ email: null, phone: "03111111111" });
    await makeUser({ email: "gone@gym.test", isActive: false });
    await requestPasswordReset("03111111111");
    await requestPasswordReset("nobody@gym.test");
    await requestPasswordReset("gone@gym.test");
    expect(testOutbox).toHaveLength(0);
    expect(await prisma.passwordToken.count()).toBe(0);
  });

  it("FR-AUTH-4: the reset token is stored only as a hash and expires after 30 minutes", async () => {
    const t0 = new Date("2026-12-17T10:00:00Z");
    await makeUser({ email: "exp@gym.test" });
    await requestPasswordReset("exp@gym.test", t0);
    const token = tokenFromMail();

    const row = await prisma.passwordToken.findFirstOrThrow();
    expect(row.tokenHash).toBe(sha256(token));
    expect(row.expiresAt.getTime()).toBe(minutesFrom(t0, RESET_TOKEN_MINUTES).getTime());

    const late = await resetPassword(token, "new-password-1", minutesFrom(t0, RESET_TOKEN_MINUTES));
    expect(late).toEqual({ ok: false, error: RESET_LINK_ERROR });
  });

  it("FR-AUTH-4: a reset token works exactly once", async () => {
    const user = await makeUser({ email: "once@gym.test" });
    await requestPasswordReset("once@gym.test");
    const token = tokenFromMail();

    expect(await resetPassword(token, "first-new-pass")).toEqual({ ok: true });
    expect(await resetPassword(token, "second-new-pass")).toEqual({ ok: false, error: RESET_LINK_ERROR });
    expect((await login("once@gym.test", "first-new-pass")).ok).toBe(true);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.mustChangePassword).toBe(false);
  });

  it("FR-AUTH-4: two parallel uses of the same token: only one succeeds", async () => {
    await makeUser({ email: "race@gym.test" });
    await requestPasswordReset("race@gym.test");
    const token = tokenFromMail();
    const results = await Promise.all([
      resetPassword(token, "parallel-pass-a"),
      resetPassword(token, "parallel-pass-b"),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("FR-AUTH-4: a new request makes the older link invalid, and a reset ends all sessions", async () => {
    const user = await makeUser({ email: "two@gym.test" });
    const session = await createSession(user.id);
    await requestPasswordReset("two@gym.test");
    const first = tokenFromMail();
    await requestPasswordReset("two@gym.test");
    const second = tokenFromMail();

    expect((await resetPassword(first, "new-password-1")).ok).toBe(false);
    expect((await resetPassword(second, "new-password-1")).ok).toBe(true);
    expect(await validateSession(session)).toBeNull();
  });

  it("FR-AUTH-4: made-up tokens are refused", async () => {
    expect(await resetPassword("not-a-token", "whatever-123")).toEqual({ ok: false, error: RESET_LINK_ERROR });
    expect(await resetPassword("", "whatever-123")).toEqual({ ok: false, error: RESET_LINK_ERROR });
  });
});
