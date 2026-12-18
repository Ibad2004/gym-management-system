import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/guard";
import { verifyPassword } from "@/lib/password";
import { changePasswordAction } from "@/app/actions/auth";
import { checkIn, attendanceOf } from "@/lib/checkin";
import { memberAccount, memberOverview, qrSvg } from "@/lib/member-app";
import { registerMember } from "@/lib/members/register";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW, PASSWORD } from "../helpers/factory";
import { hashPassword } from "@/lib/password";

async function twoMembers() {
  const plan = await makePlan({ name: "Monthly" });
  const desk = await makeUser({ role: "Receptionist" });
  const trainer = await makeUser({ role: "Trainer", name: "Bilal Ahmed" });
  const add = async (name: string, phone: string, amount: string, trainerId?: number) => {
    const r = await registerMember(
      desk.id,
      { name, phone, planId: plan.id, trainerId: trainerId ? String(trainerId) : "", amount, method: "CASH" },
      NOW,
    );
    return prisma.member.findUniqueOrThrow({ where: { id: r.memberId } });
  };
  const ali = await add("Ali Raza", "03001112223", "2500", trainer.id);
  const sara = await add("Sara Khan", "03001112224", "1000");
  await checkIn({ kind: "token", code: ali.qrToken }, new Date("2026-12-18T18:02:00+05:00"));
  return { ali, sara };
}

describe("member phone app", () => {
  it("FR-MP-1, FR-MP-2, FR-MP-3, FR-MP-5, NFR-PRIV-1: a member sees only their own plan, payments, visits and dues", async () => {
    const { ali, sara } = await twoMembers();
    const mine = (await memberOverview(ali.userId, "2026-12-20"))!;
    expect(mine).toMatchObject({ dues: 500, status: "Active" });
    expect(mine.latest!.plan.name).toBe("Monthly");
    expect(mine.payments.map((p) => p.amountPkr)).toEqual([2500]);
    expect(mine.lastEntry!.memberId).toBe(ali.id);
    expect(await attendanceOf(mine.member.id)).toHaveLength(1);

    const hers = (await memberOverview(sara.userId, "2026-12-20"))!;
    expect(hers.member.id).toBe(sara.id);
    expect(hers.payments.map((p) => p.amountPkr)).toEqual([1000]);
    expect(hers.dues).toBe(2000);
    expect(hers.lastEntry).toBeNull();
    expect(await attendanceOf(hers.member.id)).toHaveLength(0);

    expect(await memberAccount(ali.userId)).toEqual({ name: "Ali Raza", phone: "03001112223", trainer: "Bilal Ahmed", plan: "Monthly" });
  });

  it("FR-MP-4, FR-CHK-1: the member's QR code is an SVG drawn from their token alone", async () => {
    const { ali, sara } = await twoMembers();
    const svg = await qrSvg(ali.qrToken);
    expect(svg).toMatch(/^<svg/);
    expect(svg).not.toContain(ali.qrToken);
    expect(svg).toBe(await qrSvg(ali.qrToken));
    expect(svg).not.toBe(await qrSvg(sara.qrToken));
  });

  it("FR-AUTH-8, FR-MP-1: a member changes their password with the current and new one only", async () => {
    const { ali } = await twoMembers();
    await prisma.user.update({
      where: { id: ali.userId },
      data: { passwordHash: await hashPassword(PASSWORD), mustChangePassword: false },
    });
    cookieJar.set(SESSION_COOKIE, await createSession(ali.userId));
    const data = new FormData();
    data.set("current", PASSWORD);
    data.set("password", "a-new-password-9");
    expect((await changePasswordAction(undefined, data))?.error).toBeUndefined();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: ali.userId } });
    expect(await verifyPassword("a-new-password-9", user.passwordHash)).toBe(true);
  });

  it("FR-USR-7, NFR-SEC-2, NFR-PRIV-1: members are refused on staff pages and staff on member pages", async () => {
    const { ali } = await twoMembers();
    await prisma.user.update({ where: { id: ali.userId }, data: { mustChangePassword: false } });
    cookieJar.set(SESSION_COOKIE, await createSession(ali.userId));
    expect(await redirectOf(() => requireUser("memberApp"))).toBeNull();
    for (const area of ["members", "checkin", "myMembers", "reports", "plans", "staff", "roleChanges"] as const) {
      expect(await redirectOf(() => requireUser(area))).toBe("/not-allowed");
    }
    for (const role of ["Admin", "Receptionist", "Trainer"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(() => requireUser("memberApp"))).toBe("/not-allowed");
    }
  });
});
