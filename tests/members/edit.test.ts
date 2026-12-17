import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { login } from "@/lib/auth/login";
import { SESSION_COOKIE, createSession, validateSession } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/password";
import { MESSAGES, registerMember } from "@/lib/members/register";
import { HAS_EMAIL_MESSAGE, issueMemberOneTimePassword, updateMemberDetails } from "@/lib/members/edit";
import { newOneTimePasswordAction, updateMemberAction } from "@/app/actions/members";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW, PASSWORD } from "../helpers/factory";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

async function twoMembers() {
  const plan = await makePlan({ name: "Monthly" });
  const staff = await makeUser({ role: "Receptionist" });
  const a = await registerMember(staff.id, { name: "Hamza Malik", phone: "0300 1112223", planId: plan.id, amount: "0", method: "CASH" }, NOW);
  const b = await registerMember(
    staff.id,
    { name: "Ayesha Noor", phone: "0321 7654321", email: "ayesha@mail.test", planId: plan.id, amount: "0", method: "CASH" },
    NOW,
  );
  return { a, b };
}

const details = (extra: Record<string, string> = {}) => ({
  name: "Hamza Malik",
  phone: "03001112223",
  email: "",
  emergencyContact: "",
  trainerId: "none",
  ...extra,
});

async function userOf(memberId: number) {
  return (await prisma.member.findUniqueOrThrow({ where: { id: memberId }, include: { user: true } })).user;
}

describe("edit member and new one-time password", () => {
  it("FR-MEM-4, FR-MEM-5: saves name, phone, email, emergency contact and trainer; sessions stay; the new phone is the login", async () => {
    const { a } = await twoMembers();
    const trainer = await makeUser({ role: "Trainer", name: "Bilal Ahmed" });
    const user = await userOf(a.memberId);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: user.passwordHash, mustChangePassword: false } });
    const token = await createSession(user.id);

    await updateMemberDetails(a.memberId, {
      name: "  Hamza Malik Khan ",
      phone: "+92 333 999-8887",
      email: "Hamza@Mail.test",
      emergencyContact: "Brother 0300 0000001",
      trainerId: String(trainer.id),
    });

    const member = await prisma.member.findUniqueOrThrow({ where: { id: a.memberId }, include: { user: true } });
    expect(member.user).toMatchObject({ name: "Hamza Malik Khan", phone: "03339998887", email: "hamza@mail.test" });
    expect(member).toMatchObject({ emergencyContact: "Brother 0300 0000001", trainerId: trainer.id, memberCode: a.memberCode });
    expect(await validateSession(token)).not.toBeNull();
    // The member ID, membership and payments are untouched.
    expect(await prisma.membership.count({ where: { memberId: a.memberId } })).toBe(1);

    // Removing email and trainer is allowed.
    await updateMemberDetails(a.memberId, details({ name: "Hamza Malik Khan", phone: "03339998887" }));
    expect(await prisma.member.findUniqueOrThrow({ where: { id: a.memberId }, include: { user: true } })).toMatchObject({
      trainerId: null,
      user: { email: null },
    });
  });

  it("FR-MEM-4, NFR-SEC-3: the same checks as registration, with the same messages", async () => {
    const { a } = await twoMembers();
    const inactiveTrainer = await makeUser({ role: "Trainer", isActive: false });
    await expect(updateMemberDetails(a.memberId, details({ name: " " }))).rejects.toThrow("Enter the full name.");
    await expect(updateMemberDetails(a.memberId, details({ phone: "0300-12" }))).rejects.toThrow(
      "Enter a valid phone number, at least 10 digits.",
    );
    await expect(updateMemberDetails(a.memberId, details({ email: "not-an-email" }))).rejects.toThrow(
      "Enter a valid email address, or leave it empty.",
    );
    await expect(updateMemberDetails(a.memberId, details({ trainerId: String(inactiveTrainer.id) }))).rejects.toThrow(MESSAGES.trainer);
    expect((await userOf(a.memberId)).name).toBe("Hamza Malik");
  });

  it("FR-MEM-4, FR-MEM-7: a phone or email used by another account is refused naming its owner; the member's own are fine", async () => {
    const { a, b } = await twoMembers();
    await makeUser({ role: "Trainer", name: "Sana Tariq", phone: "03451234567", email: "sana@gym.test" });

    await expect(updateMemberDetails(a.memberId, details({ phone: "0321-765 4321" }))).rejects.toThrow(
      `This phone number is already used by Ayesha Noor (${b.memberCode}).`,
    );
    await expect(updateMemberDetails(a.memberId, details({ phone: "+92 345 1234567" }))).rejects.toThrow(
      "This phone number is already used by Sana Tariq (Trainer).",
    );
    await expect(updateMemberDetails(a.memberId, details({ email: "AYESHA@mail.test" }))).rejects.toThrow(
      `This email is already used by Ayesha Noor (${b.memberCode}).`,
    );
    await expect(updateMemberDetails(a.memberId, details({ email: "sana@gym.test" }))).rejects.toThrow(
      "This email is already used by Sana Tariq (Trainer).",
    );
    // Saving the member's own phone and email again is not a duplicate.
    await updateMemberDetails(b.memberId, details({ name: "Ayesha Noor", phone: "0321 7654321", email: "ayesha@mail.test" }));
    expect((await userOf(a.memberId)).phone).toBe("03001112223");
  });

  it("FR-AUTH-9: a new one-time password is stored only as a hash, must be changed, ends every session and replaces the old password", async () => {
    const { a } = await twoMembers();
    const user = await userOf(a.memberId);
    const hashOf = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: (await makeUser({ password: PASSWORD })).passwordHash, mustChangePassword: false },
    });
    expect((await login(hashOf.phone!, PASSWORD)).ok).toBe(true);
    const one = await createSession(user.id);
    const two = await createSession(user.id);

    const issued = await issueMemberOneTimePassword(a.memberId);
    expect(issued.name).toBe("Hamza Malik");
    const after = await userOf(a.memberId);
    expect(after.passwordHash).not.toContain(issued.oneTimePassword);
    expect(await verifyPassword(issued.oneTimePassword, after.passwordHash)).toBe(true);
    expect(after.mustChangePassword).toBe(true);
    expect(await validateSession(one)).toBeNull();
    expect(await validateSession(two)).toBeNull();
    expect((await login("03001112223", PASSWORD)).ok).toBe(false);
    const fresh = await login("03001112223", issued.oneTimePassword);
    expect(fresh.ok && fresh.mustChangePassword).toBe(true);
  });

  it("FR-AUTH-9: a member who has an email is refused a new one-time password", async () => {
    const { b } = await twoMembers();
    const before = (await userOf(b.memberId)).passwordHash;
    await expect(issueMemberOneTimePassword(b.memberId)).rejects.toThrow(HAS_EMAIL_MESSAGE);
    expect((await userOf(b.memberId)).passwordHash).toBe(before);
  });

  it("FR-MEM-4, FR-AUTH-9, FR-USR-7, NFR-SEC-2: only Admin and Receptionist may edit or make a one-time password, checked on the server", async () => {
    const { a } = await twoMembers();
    const calls = [
      () => updateMemberAction(undefined, form({ memberId: String(a.memberId), ...details({ name: "Sneaky" }) })),
      () => newOneTimePasswordAction(undefined, form({ memberId: String(a.memberId) })),
    ];
    const before = await userOf(a.memberId);

    expect(await redirectOf(calls[0]!)).toBe("/login");
    for (const role of ["Trainer", "Member"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      for (const call of calls) expect(await redirectOf(call)).toBe("/not-allowed");
    }
    expect(await userOf(a.memberId)).toEqual(before);

    for (const role of ["Receptionist", "Admin"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(calls[0]!)).toBe(`/members/${a.memberId}?saved=1`);
      expect(await newOneTimePasswordAction(undefined, form({ memberId: String(a.memberId) }))).toMatchObject({
        name: "Sneaky",
      });
    }
    const refused = await updateMemberAction(undefined, form({ memberId: String(a.memberId), ...details({ phone: "12" }) }));
    expect(refused).toMatchObject({ error: MESSAGES.phone, values: { phone: "12" } });
  });
});
