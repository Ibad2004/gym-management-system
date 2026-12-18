import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/guard";
import { checkInAction } from "@/app/actions/checkin";
import { attendanceOf, checkIn, parseMemberCode, recentEntries } from "@/lib/checkin";
import { registerMember } from "@/lib/members/register";
import { setMemberActive } from "@/lib/members/manage";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser, NOW } from "../helpers/factory";

/** A member on a 30 day plan from 17 Dec 2026, so the last day is 15 Jan 2027. */
async function newMember(phone = "03001112223", name = "Ali Raza") {
  const plan = (await prisma.plan.findFirst()) ?? (await makePlan({ name: "Monthly" }));
  const staff = await makeUser({ role: "Receptionist" });
  const r = await registerMember(staff.id, { name, phone, planId: plan.id, amount: "2500", method: "CASH" }, NOW);
  return prisma.member.findUniqueOrThrow({ where: { id: r.memberId } });
}

const at = (time: string) => new Date(`${time}+05:00`);
const byId = (code: string, now: Date) => checkIn({ kind: "memberId", code }, now);
const rows = () => prisma.attendance.findMany({ orderBy: { id: "asc" } });

describe("QR check-in", () => {
  it("FR-CHK-1: every member gets their own random 32 character token that is not the member ID or phone", async () => {
    const a = await newMember();
    const b = await newMember("03001112224", "Sara Khan");
    for (const m of [a, b]) {
      expect(m.qrToken).toMatch(/^[0-9a-f]{32}$/);
      expect(m.qrToken).not.toContain(m.memberCode);
      expect(m.qrToken).not.toContain("0300111222");
    }
    expect(a.qrToken).not.toBe(b.qrToken);
    await expect(prisma.member.update({ where: { id: b.id }, data: { qrToken: a.qrToken } })).rejects.toThrow();
  });

  it("FR-CHK-2, FR-CHK-3: a scanned token shows name, plan, end date, status and dues and logs the entry", async () => {
    const m = await newMember();
    const r = await checkIn({ kind: "token", code: m.qrToken }, at("2026-12-20T17:52:00"));
    expect(r).toEqual({
      kind: "accepted",
      time: "17:52",
      refusal: null,
      member: { id: m.id, name: "Ali Raza", code: "GYM-0001", planName: "Monthly", endDate: "15 Jan 2027", status: "Active" },
      dues: 500,
    });
    expect(await rows()).toMatchObject([{ memberId: m.id, result: "Entered", reason: null }]);
  });

  it("FR-CHK-3, FR-CHK-7: entry is allowed up to the end of the end date in Karachi and refused, with the reason, after it", async () => {
    await newMember();
    expect((await byId("GYM-0001", at("2027-01-15T23:59:00"))).kind).toBe("accepted");
    const late = await byId("GYM-0001", at("2027-01-16T00:30:00"));
    expect(late).toMatchObject({ kind: "refused", refusal: "expired", member: { status: "Expired" } });
    expect((await rows())[1]).toMatchObject({ result: "Refused", reason: "Membership expired", checkedAt: at("2027-01-16T00:30:00") });
  });

  it("FR-CHK-3, FR-CHK-7: a deactivated member is refused and the refusal is saved with the reason", async () => {
    const m = await newMember();
    await setMemberActive(m.id, false);
    const r = await byId("1", at("2026-12-20T10:00:00"));
    expect(r).toMatchObject({ kind: "refused", refusal: "deactivated", member: { status: "Inactive" } });
    expect(await rows()).toMatchObject([{ result: "Refused", reason: "Member deactivated" }]);
  });

  it("FR-CHK-4: a second entry within 10 minutes saves nothing; 10 minutes and 1 second later it is saved", async () => {
    await newMember();
    expect((await byId("1", at("2026-12-20T10:00:00"))).kind).toBe("accepted");
    expect(await byId("1", at("2026-12-20T10:05:00"))).toEqual({ kind: "duplicate", name: "Ali Raza" });
    expect((await byId("1", at("2026-12-20T10:10:00"))).kind).toBe("duplicate");
    expect(await rows()).toHaveLength(1);
    expect((await byId("1", at("2026-12-20T10:10:01"))).kind).toBe("accepted");
    expect(await rows()).toHaveLength(2);
  });

  it("FR-CHK-4, NFR-REL-2: two scans of the same member at the same moment give one entry", async () => {
    const m = await newMember();
    const now = at("2026-12-20T10:00:00");
    const both = await Promise.all([checkIn({ kind: "token", code: m.qrToken }, now), byId("1", now)]);
    expect(both.map((r) => r.kind).sort()).toEqual(["accepted", "duplicate"]);
    expect(await rows()).toHaveLength(1);
  });

  it("FR-CHK-5: a typed ID ignores case, and a bare number means the member ID", async () => {
    expect(parseMemberCode("gym-0142")).toBe("GYM-0142");
    expect(parseMemberCode(" 142 ")).toBe("GYM-0142");
    expect(parseMemberCode("GYM0142")).toBe("GYM-0142");
    expect(parseMemberCode("Ali")).toBeNull();
    await newMember();
    expect((await byId("gym-0001", at("2026-12-20T10:00:00"))).kind).toBe("accepted");
  });

  it("FR-CHK-2, NFR-SEC-3: an unknown token, ID or other text finds no member and saves nothing", async () => {
    const m = await newMember();
    const now = at("2026-12-20T10:00:00");
    for (const input of [
      { kind: "token" as const, code: "0".repeat(32) },
      { kind: "token" as const, code: m.memberCode },
      { kind: "memberId" as const, code: m.qrToken },
      { kind: "memberId" as const, code: "999" },
      { kind: "memberId" as const, code: "" },
      { kind: "token" as const, code: "https://example.com/".repeat(10) },
    ]) {
      expect(await checkIn(input, now)).toEqual({ kind: "unknown" });
    }
    expect(await rows()).toHaveLength(0);
  });

  it("FR-CHK-6: attendance is kept, listed newest first, and cannot be changed or deleted", async () => {
    const m = await newMember();
    await byId("1", at("2026-12-19T10:00:00"));
    await byId("1", at("2026-12-20T10:00:00"));
    expect((await attendanceOf(m.id)).map((r) => r.checkedAt)).toEqual([at("2026-12-20T10:00:00"), at("2026-12-19T10:00:00")]);
    // Only today's rows (Karachi) are "recent".
    expect((await recentEntries(at("2026-12-20T23:00:00"))).map((e) => [e.name, e.result])).toEqual([["Ali Raza", "Entered"]]);
    await expect(prisma.attendance.deleteMany()).rejects.toThrow();
    await expect(prisma.attendance.updateMany({ data: { result: "Refused", reason: "x" } })).rejects.toThrow();
  });

  it("NFR-PERF-2: a check-in answers in under 2 seconds", async () => {
    const m = await newMember();
    const started = performance.now();
    await checkIn({ kind: "token", code: m.qrToken });
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("FR-CHK-5, FR-USR-7, NFR-SEC-2: only Admin and Receptionist may check in, checked on the server", async () => {
    await newMember();
    const call = () => checkInAction({ kind: "memberId", code: "1" });
    expect(await redirectOf(call)).toBe("/login");
    for (const role of ["Trainer", "Member"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(call)).toBe("/not-allowed");
      expect(await redirectOf(() => requireUser("checkin"))).toBe("/not-allowed");
    }
    expect(await rows()).toHaveLength(0);
    for (const role of ["Admin", "Receptionist"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(call)).toBeNull();
    }
  });
});
