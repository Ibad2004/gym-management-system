import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { duesOf, memberStatus, type MemberStatus } from "./status";

export const PAGE_SIZE = 25;
export const FILTERS = ["all", "active", "expired", "inactive", "dues", "ending"] as const;
export type MemberFilter = (typeof FILTERS)[number];

export function parseFilter(value: unknown): MemberFilter {
  return FILTERS.includes(value as MemberFilter) ? (value as MemberFilter) : "all";
}

/** "Ending soon" looks 7, 14 or 30 days ahead; 14 unless another is chosen. */
export const ENDING_DAYS = [7, 14, 30] as const;
export type EndingDays = (typeof ENDING_DAYS)[number];

export function parseEndingDays(value: unknown): EndingDays {
  const n = Number(value);
  return ENDING_DAYS.includes(n as EndingDays) ? (n as EndingDays) : 14;
}

export type MemberRow = {
  id: number;
  code: string;
  name: string;
  phone: string | null;
  planName: string | null;
  endDate: Date | null;
  status: MemberStatus;
  dues: number;
};

export type MemberList = {
  rows: MemberRow[];
  counts: Record<MemberFilter, number>;
  total: number;
  page: number;
  pageCount: number;
};

/** Search ignores case, spaces and dashes; matches name, phone digits and member code. */
function searchCondition(q: string): Prisma.Sql {
  const text = q.toLowerCase().replace(/[\s-]/g, "");
  if (!text) return Prisma.sql`TRUE`;
  let digits = q.replace(/\D/g, "");
  if (/^\s*\+?92/.test(q) && digits.startsWith("92")) digits = "0" + digits.slice(2);
  const like = `%${text}%`;
  const parts = [
    Prisma.sql`replace(replace(lower(name), ' ', ''), '-', '') LIKE ${like}`,
    Prisma.sql`replace(lower(code), '-', '') LIKE ${like}`,
  ];
  if (digits.length >= 3) parts.push(Prisma.sql`coalesce(phone, '') LIKE ${`%${digits}%`}`);
  return Prisma.sql`(${Prisma.join(parts, " OR ")})`;
}

/** Active members whose membership ends today or within the next `days` days. */
function endingSql(today: string, days: EndingDays): Prisma.Sql {
  return Prisma.sql`(status = 'Active' AND end_date <= ${today}::date + ${days}::int)`;
}

function filterSql(filter: MemberFilter, today: string, days: EndingDays): Prisma.Sql {
  switch (filter) {
    case "all":
      return Prisma.sql`TRUE`;
    case "active":
      return Prisma.sql`status = 'Active'`;
    case "expired":
      return Prisma.sql`status = 'Expired'`;
    case "inactive":
      return Prisma.sql`status = 'Inactive'`;
    case "dues":
      return Prisma.sql`dues > 0`;
    case "ending":
      return endingSql(today, days);
  }
}

/** One row per member with status and dues derived from the latest membership (nothing is stored). */
function derivedRows(today: string) {
  return Prisma.sql`
    WITH latest AS (
      SELECT DISTINCT ON (member_id) id, member_id, plan_id, price_at_purchase, end_date
      FROM memberships ORDER BY member_id, end_date DESC, id DESC
    ),
    paid AS (SELECT membership_id, SUM(amount_pkr)::int AS paid FROM payments GROUP BY membership_id),
    rows AS (
      SELECT m.id, m.member_code AS code, m.created_at, u.name, u.phone, p.name AS plan_name, l.end_date,
        CASE WHEN l.id IS NULL THEN 0 ELSE l.price_at_purchase - coalesce(pd.paid, 0) END AS dues,
        CASE WHEN NOT m.is_active THEN 'Inactive'
             WHEN l.end_date IS NULL OR l.end_date < ${today}::date THEN 'Expired'
             ELSE 'Active' END AS status
      FROM members m
      JOIN users u ON u.id = m.user_id
      LEFT JOIN latest l ON l.member_id = m.id
      LEFT JOIN plans p ON p.id = l.plan_id
      LEFT JOIN paid pd ON pd.membership_id = l.id
    )`;
}

export async function listMembers(
  opts: { q?: string; filter?: MemberFilter; page?: number; days?: EndingDays },
  today: string,
): Promise<MemberList> {
  const q = (opts.q ?? "").trim().slice(0, 100);
  const filter = opts.filter ?? "all";
  const days = opts.days ?? 14;
  const search = searchCondition(q);

  const [countRow] = await prisma.$queryRaw<Record<MemberFilter, number>[]>`
    ${derivedRows(today)}
    SELECT COUNT(*)::int AS "all",
      COUNT(*) FILTER (WHERE status = 'Active')::int AS active,
      COUNT(*) FILTER (WHERE status = 'Expired')::int AS expired,
      COUNT(*) FILTER (WHERE status = 'Inactive')::int AS inactive,
      COUNT(*) FILTER (WHERE dues > 0)::int AS dues,
      COUNT(*) FILTER (WHERE ${endingSql(today, days)})::int AS ending
    FROM rows WHERE ${search}`;
  const counts = countRow!;
  const total = counts[filter];
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(opts.page ?? 1)), pageCount);

  const raw = await prisma.$queryRaw<
    { id: number; code: string; name: string; phone: string | null; plan_name: string | null; end_date: Date | null; status: MemberStatus; dues: number }[]
  >`
    ${derivedRows(today)}
    SELECT id, code, name, phone, plan_name, end_date, status, dues::int AS dues FROM rows
    WHERE ${search} AND ${filterSql(filter, today, days)}
    ORDER BY ${filter === "ending" ? Prisma.sql`end_date ASC, id ASC` : Prisma.sql`created_at DESC, id DESC`}
    LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;

  return {
    rows: raw.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      phone: r.phone,
      planName: r.plan_name,
      endDate: r.end_date,
      status: r.status,
      dues: r.dues,
    })),
    counts,
    total,
    page,
    pageCount,
  };
}

export async function getMemberProfile(memberId: number, today: string) {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    include: {
      user: true,
      trainer: { select: { id: true, name: true } },
      memberships: {
        orderBy: [{ endDate: "desc" }, { id: "desc" }],
        include: {
          plan: true,
          payments: {
            orderBy: { paidAt: "desc" },
            include: { recorder: { select: { name: true } }, reversedBy: { select: { id: true } } },
          },
        },
      },
    },
  });
  if (!member) return null;
  const latest = member.memberships[0] ?? null;
  return {
    member,
    latest,
    status: memberStatus(member.isActive, latest?.endDate ?? null, today),
    paid: latest ? latest.payments.reduce((s, p) => s + p.amountPkr, 0) : 0,
    dues: latest ? duesOf(latest.priceAtPurchase, latest.payments) : 0,
    payments: member.memberships
      .flatMap((ms) => ms.payments)
      .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime() || b.id - a.id),
  };
}

/** The largest dues first, with how much is unpaid in all and by how many members. */
export async function unpaidDues(today: string, take = 5) {
  const [totals] = await prisma.$queryRaw<{ total: number; members: number }[]>`
    ${derivedRows(today)}
    SELECT coalesce(SUM(dues), 0)::int AS total, COUNT(*)::int AS members FROM rows WHERE dues > 0`;
  const largest = await prisma.$queryRaw<{ id: number; name: string; plan_name: string | null; dues: number }[]>`
    ${derivedRows(today)}
    SELECT id, name, plan_name, dues::int AS dues FROM rows WHERE dues > 0 ORDER BY dues DESC, id ASC LIMIT ${take}`;
  return {
    total: totals!.total,
    members: totals!.members,
    largest: largest.map((r) => ({ id: r.id, name: r.name, planName: r.plan_name, dues: r.dues })),
  };
}

/** What a signed-in member sees on their home page. */
export async function getMemberHome(userId: number, today: string) {
  const member = await prisma.member.findUnique({ where: { userId }, select: { id: true } });
  return member ? getMemberProfile(member.id, today) : null;
}

export function listActiveTrainers() {
  return prisma.user.findMany({
    where: { role: "Trainer", isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}
