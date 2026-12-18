import { z } from "zod";
import { prisma } from "@/lib/db";
import { dayStart, formatDay, formatTime, fromDbDate, todayInKarachi } from "@/lib/dates";
import { duesOf, memberStatus, type MemberStatus } from "@/lib/members/status";

/** A second entry this soon after the last one is ignored (FR-CHK-4). */
export const DUPLICATE_MINUTES = 10;

export const REFUSAL = { expired: "Membership expired", deactivated: "Member deactivated" } as const;

export const checkInSchema = z.object({
  kind: z.enum(["token", "memberId"]),
  code: z.string().trim().min(1).max(64),
});
export type CheckInInput = z.input<typeof checkInSchema>;

export type CheckInResult =
  | { kind: "unknown" }
  | { kind: "duplicate"; name: string }
  | {
      kind: "accepted" | "refused";
      time: string;
      refusal: keyof typeof REFUSAL | null;
      member: { id: number; name: string; code: string; planName: string | null; endDate: string | null; status: MemberStatus };
      dues: number;
    };

/** "gym-0142", "GYM 0142" and "142" all mean GYM-0142 (FR-CHK-5). */
export function parseMemberCode(text: string): string | null {
  const digits = text.replace(/\s/g, "").match(/^(?:GYM-?)?(\d{1,9})$/i)?.[1];
  return digits ? `GYM-${String(Number(digits)).padStart(4, "0")}` : null;
}

/**
 * One scan or typed ID. The member row is locked for the whole decision, so two scans of
 * the same member at the same moment are handled one after the other.
 */
export async function checkIn(input: CheckInInput, now = new Date()): Promise<CheckInResult> {
  const parsed = checkInSchema.safeParse(input);
  if (!parsed.success) return { kind: "unknown" };
  const { kind, code } = parsed.data;
  const memberCode = kind === "memberId" ? parseMemberCode(code) : null;
  const token = kind === "token" && /^[0-9a-f]{32}$/.test(code) ? code : null;
  if (!memberCode && !token) return { kind: "unknown" };

  return prisma.$transaction(async (tx) => {
    const locked = token
      ? await tx.$queryRaw<{ id: number }[]>`SELECT id FROM members WHERE qr_token = ${token} FOR UPDATE`
      : await tx.$queryRaw<{ id: number }[]>`SELECT id FROM members WHERE member_code = ${memberCode} FOR UPDATE`;
    if (!locked[0]) return { kind: "unknown" };

    const member = await tx.member.findUniqueOrThrow({
      where: { id: locked[0].id },
      include: {
        user: { select: { name: true } },
        memberships: {
          orderBy: [{ endDate: "desc" }, { id: "desc" }],
          take: 1,
          include: { plan: { select: { name: true } }, payments: { select: { amountPkr: true } } },
        },
      },
    });
    const latest = member.memberships[0] ?? null;
    const status = memberStatus(member.isActive, latest?.endDate ?? null, todayInKarachi(now));
    const refusal = status === "Active" ? null : status === "Inactive" ? "deactivated" : "expired";

    if (!refusal) {
      const recent = await tx.attendance.findFirst({
        where: {
          memberId: member.id,
          result: "Entered",
          checkedAt: { gte: new Date(now.getTime() - DUPLICATE_MINUTES * 60_000) },
        },
      });
      if (recent) return { kind: "duplicate", name: member.user.name };
    }
    await tx.attendance.create({
      data: {
        memberId: member.id,
        checkedAt: now,
        result: refusal ? "Refused" : "Entered",
        reason: refusal && REFUSAL[refusal],
      },
    });
    return {
      kind: refusal ? "refused" : "accepted",
      time: formatTime(now),
      refusal,
      member: {
        id: member.id,
        name: member.user.name,
        code: member.memberCode,
        planName: latest?.plan.name ?? null,
        endDate: latest ? formatDay(fromDbDate(latest.endDate)) : null,
        status,
      },
      dues: latest ? duesOf(latest.priceAtPurchase, latest.payments) : 0,
    };
  });
}

export type Entry = { id: number; name: string; at: Date; result: "Entered" | "Refused" };

/** Today's newest check-ins (Karachi day), newest first. */
export async function recentEntries(now = new Date(), take = 8): Promise<Entry[]> {
  const rows = await prisma.attendance.findMany({
    where: { checkedAt: { gte: dayStart(todayInKarachi(now)) } },
    orderBy: [{ checkedAt: "desc" }, { id: "desc" }],
    take,
    include: { member: { select: { user: { select: { name: true } } } } },
  });
  return rows.map((r) => ({ id: r.id, name: r.member.user.name, at: r.checkedAt, result: r.result }));
}

/** A member's own check-ins, newest first (FR-CHK-6). */
export function attendanceOf(memberId: number, take = 30) {
  return prisma.attendance.findMany({
    where: { memberId },
    orderBy: [{ checkedAt: "desc" }, { id: "desc" }],
    take,
  });
}
