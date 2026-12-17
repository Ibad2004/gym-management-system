import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { login } from "@/lib/auth/login";
import { SESSION_COOKIE, createSession, validateSession } from "@/lib/auth/session";
import { changePasswordAction, logoutAction } from "@/app/actions/auth";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { PASSWORD, makeUser } from "../helpers/factory";

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("log out and own password", () => {
  it("FR-AUTH-2: log out ends the session on the server and clears the cookie", async () => {
    const user = await makeUser({ email: "out@gym.test" });
    const token = await createSession(user.id);
    const other = await createSession(user.id);
    cookieJar.set(SESSION_COOKIE, token);

    expect(await redirectOf(() => logoutAction())).toBe("/login");
    expect(cookieJar.has(SESSION_COOKIE)).toBe(false);
    // The token no longer works, even if someone kept a copy of it.
    expect(await validateSession(token)).toBeNull();
    // Only this device is logged out.
    expect(await validateSession(other)).not.toBeNull();
  });

  it("FR-AUTH-8: a user changes their own password; the old one stops working and other devices are logged out", async () => {
    const user = await makeUser({ email: "own@gym.test" });
    const here = await createSession(user.id);
    const elsewhere = await createSession(user.id);
    cookieJar.set(SESSION_COOKIE, here);

    const wrong = await changePasswordAction(
      undefined,
      form({ current: "not-my-password", password: "brand-new-pass-1", confirm: "brand-new-pass-1" }),
    );
    expect(wrong?.error).toBe("Your current password is not correct.");
    expect((await login("own@gym.test", PASSWORD)).ok).toBe(true);

    const done = await changePasswordAction(
      undefined,
      form({ current: PASSWORD, password: "brand-new-pass-1", confirm: "brand-new-pass-1" }),
    );
    expect(done?.message).toBeDefined();

    expect((await login("own@gym.test", PASSWORD)).ok).toBe(false);
    expect((await login("own@gym.test", "brand-new-pass-1")).ok).toBe(true);
    expect(await validateSession(here)).not.toBeNull();
    expect(await validateSession(elsewhere)).toBeNull();
    expect(await prisma.user.count()).toBe(1);
  });
});
