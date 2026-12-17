import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { listMembers, parseEndingDays } from "@/lib/members/queries";
import { registerMember } from "@/lib/members/register";
import { setMemberActive } from "@/lib/members/manage";
import { addDays, toDbDate } from "@/lib/dates";
import { makePlan, makeUser, NOW } from "../helpers/factory";

const TODAY = "2026-12-17";

/** Members whose membership ends `endsIn` days from today (negative: already ended). */
async function seed(ends: Record<string, number>) {
  const staff = await makeUser({ role: "Receptionist" });
  const plan = await makePlan({ name: "Monthly" });
  const ids: Record<string, number> = {};
  let n = 0;
  for (const [name, endsIn] of Object.entries(ends)) {
    n += 1;
    const r = await registerMember(
      staff.id,
      { name, phone: `0300${String(n).padStart(7, "0")}`, planId: plan.id, amount: "3000", method: "CASH" },
      NOW,
    );
    await prisma.membership.updateMany({
      where: { memberId: r.memberId },
      data: { startDate: toDbDate(addDays(TODAY, endsIn - 29)), endDate: toDbDate(addDays(TODAY, endsIn)) },
    });
    ids[name] = r.memberId;
  }
  return ids;
}

describe("ending soon", () => {
  it("FR-REN-2: lists Active members ending today or within 7, 14 or 30 days, soonest first, filtered on the server", async () => {
    const ids = await seed({ Later: 25, Today: 0, Week: 7, Fortnight: 14, Month: 30, Beyond: 31, Gone: -1, Off: 3 });
    await setMemberActive(ids.Off!, false);

    const names = async (days?: 7 | 14 | 30) => (await listMembers({ filter: "ending", days }, TODAY)).rows.map((r) => r.name);
    expect(await names(7)).toEqual(["Today", "Week"]);
    expect(await names()).toEqual(["Today", "Week", "Fortnight"]);
    expect(await names(14)).toEqual(["Today", "Week", "Fortnight"]);
    expect(await names(30)).toEqual(["Today", "Week", "Fortnight", "Later", "Month"]);

    // The pill count follows the chosen number of days and the search.
    expect((await listMembers({ days: 30 }, TODAY)).counts.ending).toBe(5);
    expect((await listMembers({ days: 7 }, TODAY)).counts.ending).toBe(2);
    expect((await listMembers({ q: "week", days: 30 }, TODAY)).counts.ending).toBe(1);
  });

  it("FR-REN-2: only 7, 14 and 30 days can be chosen; anything else means 14", () => {
    expect([parseEndingDays("7"), parseEndingDays("30"), parseEndingDays("14")]).toEqual([7, 30, 14]);
    expect([parseEndingDays("9"), parseEndingDays(undefined), parseEndingDays("-1; DROP TABLE")]).toEqual([14, 14, 14]);
  });
});
