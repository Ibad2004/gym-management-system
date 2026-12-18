import { prisma } from "@/lib/db";
import { addDays, dayStart, fromDbDate, todayInKarachi } from "@/lib/dates";
import { listMembers, unpaidDues } from "@/lib/members/queries";
import { recentEntries } from "@/lib/checkin";

/** The days from `from` to `to`, both included. */
function daysFrom(from: string, to: string): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

/** "+13% vs last month", or "First month" when there is nothing to compare with. */
export function monthChange(thisMonth: number, lastMonth: number): string {
  if (lastMonth <= 0) return "First month";
  const percent = Math.round(((thisMonth - lastMonth) / lastMonth) * 100);
  return `${percent >= 0 ? "+" : ""}${percent}% vs last month`;
}

/**
 * Every figure on the Dashboard, with days and months as they are in Karachi.
 * Revenue is the sum of the payments, so a reversal takes its amount off again.
 */
export async function dashboard(now = new Date()) {
  const today = todayInKarachi(now);
  const monthFirst = `${today.slice(0, 7)}-01`;
  const lastMonthFirst = `${addDays(monthFirst, -1).slice(0, 7)}-01`;
  const week = daysFrom(addDays(today, -6), today);
  const month30 = daysFrom(addDays(today, -29), today);
  const end = dayStart(addDays(today, 1));

  const [payments, visits, members, list, ending, dues, entries] = await Promise.all([
    prisma.payment.findMany({
      // Far enough back for last month and for the whole 7 day line.
      where: { paidAt: { gte: dayStart(lastMonthFirst < week[0]! ? lastMonthFirst : week[0]!), lt: end } },
      select: { amountPkr: true, paidAt: true, reversesId: true },
    }),
    prisma.attendance.findMany({
      where: { result: "Entered", checkedAt: { gte: dayStart(month30[0]!), lt: end } },
      select: { checkedAt: true },
    }),
    prisma.member.findMany({
      select: { isActive: true, createdAt: true, memberships: { select: { startDate: true, endDate: true } } },
    }),
    listMembers({ filter: "all" }, today),
    listMembers({ filter: "ending", days: 14 }, today),
    unpaidDues(today),
    recentEntries(now),
  ]);

  const paid = payments.map((p) => ({ amount: p.amountPkr, day: todayInKarachi(p.paidAt), reversal: p.reversesId !== null }));
  const sumBetween = (from: string, to: string) =>
    paid.reduce((sum, p) => (p.day >= from && p.day <= to ? sum + p.amount : sum), 0);

  const people = members.map((m) => ({
    isActive: m.isActive,
    joined: todayInKarachi(m.createdAt),
    periods: m.memberships.map((x) => ({ start: fromDbDate(x.startDate), end: fromDbDate(x.endDate) })),
  }));
  /** Members (not deactivated today) who were Active or Expired on a day. */
  function countOn(day: string) {
    let active = 0;
    let expired = 0;
    for (const m of people) {
      const ends = m.periods.filter((p) => p.start <= day).map((p) => p.end);
      if (!m.isActive || ends.length === 0) continue;
      if (ends.sort().at(-1)! >= day) active += 1;
      else expired += 1;
    }
    return { active, expired };
  }
  const history = week.map(countOn);

  // Expired now, and the last membership ended within the past 30 days.
  const toFollowUp = people.filter((m) => {
    const last = m.periods.map((p) => p.end).sort().at(-1);
    return m.isActive && last !== undefined && last < today && last >= addDays(today, -30);
  }).length;

  const perDay = new Map(month30.map((d) => [d, 0]));
  for (const v of visits) {
    const day = todayInKarachi(v.checkedAt);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const checkIns = month30.map((day) => ({ day, count: perDay.get(day) ?? 0 }));

  return {
    revenueToday: {
      amount: sumBetween(today, today),
      payments: paid.filter((p) => p.day === today && !p.reversal).length,
      line: week.map((d) => sumBetween(d, d)),
    },
    revenueMonth: {
      amount: sumBetween(monthFirst, today),
      change: monthChange(sumBetween(monthFirst, today), sumBetween(lastMonthFirst, addDays(monthFirst, -1))),
      // The month's running total at the end of each day.
      line: week.map((d) => sumBetween(`${d.slice(0, 7)}-01`, d)),
    },
    active: {
      count: list.counts.active,
      newThisMonth: people.filter((m) => m.joined >= monthFirst && m.joined <= today).length,
      line: history.map((h) => h.active),
    },
    expired: { count: list.counts.expired, toFollowUp, line: history.map((h) => h.expired) },
    checkIns,
    busiest: Math.max(...checkIns.map((c) => c.count)),
    entriesToday: checkIns.at(-1)!.count,
    entries,
    endingSoon: ending.rows.slice(0, 5),
    dues,
  };
}
