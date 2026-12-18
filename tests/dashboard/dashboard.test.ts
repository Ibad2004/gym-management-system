import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, createSession } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/guard";
import { checkIn } from "@/lib/checkin";
import { dashboard, monthChange } from "@/lib/dashboard";
import { registerMember } from "@/lib/members/register";
import { recordPayment, reversePayment } from "@/lib/payments";
import type { Role } from "@/generated/prisma/enums";
import { cookieJar, redirectOf } from "../helpers/next-mocks";
import { makePlan, makeUser } from "../helpers/factory";

const at = (time: string) => new Date(`${time}+05:00`);

async function fixture() {
  const month = await makePlan({ name: "Monthly", days: 30, price: 3000 });
  const week = await makePlan({ name: "Weekly", days: 7, price: 900 });
  const admin = await makeUser({ role: "Admin" });
  const add = async (name: string, phone: string, planId: number, amount: string, joined: string) => {
    const r = await registerMember(admin.id, { name, phone, planId, amount, method: "CASH" }, at(joined));
    // The database stamps the row with the real clock; the test moves it to its own day.
    await prisma.member.update({ where: { id: r.memberId }, data: { createdAt: at(joined) } });
    return r.memberId;
  };
  // Last month: 2,000. Its membership ran out on 16 December.
  const old = await add("Old Timer", "03001110001", month.id, "2000", "2026-11-17T10:00:00");
  // One minute before and after midnight in Karachi (19:00 UTC).
  const late = await add("Late Night", "03001110002", month.id, "1000", "2026-12-16T23:59:00");
  const soon = await add("Ends Soon", "03001110003", week.id, "900", "2026-12-17T00:01:00");
  return { admin, old, late, soon };
}

describe("dashboard", () => {
  it("FR-DSH-1: revenue for today and this month takes reversals off and follows Karachi days", async () => {
    const { admin, late } = await fixture();
    const wrong = await recordPayment(admin.id, late, { amount: "500", method: "CASH" }, at("2026-12-17T09:00:00"));
    await reversePayment(admin.id, wrong.paymentId, "Entered the wrong amount", at("2026-12-17T09:05:00"));
    const d = await dashboard(at("2026-12-17T12:00:00"));
    // Today: 900 + 500 - 500. The 1,000 of 23:59 belongs to yesterday.
    expect(d.revenueToday).toMatchObject({ amount: 900, payments: 2 });
    expect(d.revenueToday.line.slice(-2)).toEqual([1000, 900]);
    expect(d.revenueMonth).toMatchObject({ amount: 1900, change: "-5% vs last month" });
    expect(d.revenueMonth.line.slice(-2)).toEqual([1000, 1900]);
  });

  it("FR-DSH-1: the month change says First month when last month took nothing", () => {
    expect(monthChange(1130, 1000)).toBe("+13% vs last month");
    expect(monthChange(920, 1000)).toBe("-8% vs last month");
    expect(monthChange(500, 0)).toBe("First month");
  });

  it("FR-DSH-1, FR-PAY-4: active, expired, new, ending soon and unpaid dues", async () => {
    const { old, late, soon } = await fixture();
    const d = await dashboard(at("2026-12-17T12:00:00"));
    expect(d.active).toMatchObject({ count: 2, newThisMonth: 2 });
    expect(d.expired).toMatchObject({ count: 1, toFollowUp: 1 });
    expect(d.active.line.at(-1)).toBe(2);
    expect(d.expired.line.slice(-2)).toEqual([0, 1]);
    expect(d.endingSoon.map((m) => m.id)).toEqual([soon]);
    expect(d.dues).toMatchObject({ total: 3000, members: 2 });
    expect(d.dues.largest.map((m) => [m.id, m.dues])).toEqual([
      [late, 2000],
      [old, 1000],
    ]);
  });

  it("FR-DSH-1, FR-CHK-6: check-ins per day count only entries, over 30 Karachi days", async () => {
    const { old, late, soon } = await fixture();
    const scan = (id: number, time: string) =>
      prisma.member.findUniqueOrThrow({ where: { id } }).then((m) => checkIn({ kind: "token", code: m.qrToken }, at(time)));
    await scan(late, "2026-12-16T23:59:30");
    await scan(soon, "2026-12-17T00:01:30");
    await scan(late, "2026-12-17T10:00:00");
    await scan(old, "2026-12-17T10:05:00"); // refused
    const d = await dashboard(at("2026-12-17T12:00:00"));
    expect(d.checkIns).toHaveLength(30);
    expect(d.checkIns[0]!.day).toBe("2026-11-18");
    expect(d.checkIns.slice(-2)).toEqual([
      { day: "2026-12-16", count: 1 },
      { day: "2026-12-17", count: 2 },
    ]);
    expect(d.busiest).toBe(2);
    expect(d.entriesToday).toBe(2);
    expect(d.entries.map((e) => e.result)).toEqual(["Refused", "Entered", "Entered"]);
  });

  it("FR-USR-7, NFR-SEC-2: only the Admin opens the Dashboard", async () => {
    for (const role of ["Admin", "Receptionist", "Trainer", "Member"] as Role[]) {
      cookieJar.clear();
      cookieJar.set(SESSION_COOKIE, await createSession((await makeUser({ role })).id));
      expect(await redirectOf(() => requireUser("reports"))).toBe(role === "Admin" ? null : "/not-allowed");
    }
  });
});
