import { prisma } from "@/lib/db";
import { dayStart, daysBetween, fromDbDate, todayInKarachi } from "@/lib/dates";
import { duesOf, memberStatus } from "@/lib/members/status";

/**
 * The members assigned to one trainer, soonest end date first (no membership last).
 * Only what the trainer may see is read: no phone numbers, no payment list.
 */
export async function assignedMembers(trainerId: number, now = new Date()) {
  const today = todayInKarachi(now);
  const members = await prisma.member.findMany({
    where: { trainerId },
    select: {
      id: true,
      isActive: true,
      user: { select: { name: true } },
      memberships: {
        orderBy: [{ endDate: "desc" }, { id: "desc" }],
        take: 1,
        select: {
          endDate: true,
          priceAtPurchase: true,
          plan: { select: { name: true } },
          payments: { select: { amountPkr: true } },
        },
      },
      attendance: {
        where: { result: "Entered" },
        orderBy: { checkedAt: "desc" },
        select: { checkedAt: true },
      },
    },
  });
  const monthStart = dayStart(`${today.slice(0, 7)}-01`);
  return members
    .map((m) => {
      const latest = m.memberships[0] ?? null;
      const endDate = latest ? fromDbDate(latest.endDate) : null;
      return {
        id: m.id,
        name: m.user.name,
        planName: latest?.plan.name ?? null,
        status: memberStatus(m.isActive, endDate, today),
        visitsThisMonth: m.attendance.filter((a) => a.checkedAt >= monthStart).length,
        lastVisit: m.attendance[0]?.checkedAt ?? null,
        endDate,
        daysToEnd: endDate ? daysBetween(today, endDate) : null,
        dues: latest ? duesOf(latest.priceAtPurchase, latest.payments) : 0,
      };
    })
    .sort((a, b) => (a.endDate ?? "9999").localeCompare(b.endDate ?? "9999") || a.name.localeCompare(b.name));
}
