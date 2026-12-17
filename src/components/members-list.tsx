import Link from "next/link";
import {
  ENDING_DAYS,
  listMembers,
  parseEndingDays,
  parseFilter,
  type EndingDays,
  type MemberFilter,
  type MemberRow,
} from "@/lib/members/queries";
import { STATUS_TONE } from "@/lib/members/status";
import { daysBetween, formatDay, fromDbDate, todayInKarachi } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import { Avatar, Card, PageBody, PageHeader, StackCard, StackList, StatusBadge, cx, pillClass, table } from "@/components/ui";

export type MembersListParams = { q?: string; filter?: string; page?: string; days?: string };

/**
 * The Members list. "renew" is the same list opened from Renew and pay:
 * choosing a member opens their renew page instead of the profile.
 */
const PILLS: { key: MemberFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "expired", label: "Expired" },
  { key: "inactive", label: "Inactive" },
  { key: "dues", label: "With dues" },
  { key: "ending", label: "Ending soon" },
];

type ListLink = { q?: string; filter?: MemberFilter; page?: number; days?: EndingDays };

function hrefFor(base: string, params: ListLink) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.filter && params.filter !== "all") sp.set("filter", params.filter);
  if (params.filter === "ending" && params.days && params.days !== 14) sp.set("days", String(params.days));
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

function DuesCell({ dues }: { dues: number }) {
  return dues > 0 ? (
    <StatusBadge tone="warn">{formatPkr(dues)}</StatusBadge>
  ) : (
    <span className="inline-flex rounded-full border border-line px-2.5 py-0.5 text-[13px] font-medium text-muted">None</span>
  );
}

function EndsCell({ row, today }: { row: MemberRow; today: string }) {
  if (!row.endDate) return <span className="text-muted">None</span>;
  const until = daysBetween(today, fromDbDate(row.endDate));
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {formatDay(row.endDate)}
      {until < 0 ? (
        <StatusBadge tone="bad">expired</StatusBadge>
      ) : until <= 7 ? (
        <StatusBadge tone="warn">{until === 0 ? "today" : `in ${until} ${until === 1 ? "day" : "days"}`}</StatusBadge>
      ) : null}
    </span>
  );
}

export async function MembersList({ mode, params }: { mode: "members" | "renew"; params: MembersListParams }) {
  const sp = params;
  const base = mode === "renew" ? "/renew" : "/members";
  const days = parseEndingDays(sp.days);
  const href = (p: ListLink) => hrefFor(base, { days, ...p });
  const rowHref = (id: number) => (mode === "renew" ? `/members/${id}/renew` : `/members/${id}`);
  const q = (sp.q ?? "").trim();
  const filter = parseFilter(sp.filter);
  const today = todayInKarachi();
  const list = await listMembers({ q, filter, page: Number(sp.page) || 1, days }, today);

  return (
    <>
      {mode === "renew" ? (
        <PageHeader title="Renew and pay" subtitle="Choose the member to renew" />
      ) : (
        <PageHeader title="Members" subtitle="Search by name, phone or member ID" />
      )}
      <PageBody>
        <Card flush className="max-md:border-0 max-md:bg-transparent">
          <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-4 max-md:border-0 max-md:px-0 max-md:pt-1">
            <form action={base} method="get" role="search" className="w-full sm:w-[340px]">
              {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
              {filter === "ending" && days !== 14 && <input type="hidden" name="days" value={days} />}
              <input
                name="q"
                defaultValue={q}
                placeholder="Search name, phone or member ID"
                aria-label="Search members"
                className="h-11 w-full rounded-[10px] border border-field bg-white px-3.5 text-[15px] max-md:h-12 placeholder:text-muted/60 focus:outline-2 focus:outline-offset-1 focus:outline-ink"
              />
            </form>
            <nav aria-label="Filter members" className="flex flex-wrap gap-2">
              {PILLS.map((p) => (
                <Link
                  key={p.key}
                  href={href({ q, filter: p.key })}
                  aria-current={filter === p.key ? "page" : undefined}
                  className={pillClass(filter === p.key)}
                >
                  {p.label} <span className="num">{list.counts[p.key]}</span>
                </Link>
              ))}
            </nav>
            <div className="flex-1" />
            {mode === "members" && (
              <Link
                href="/members/new"
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-volt bg-volt px-5 text-[15px] font-medium text-ink hover:border-volt-hover hover:bg-volt-hover max-md:w-full"
              >
                Register member
              </Link>
            )}
          </div>

          {filter === "ending" && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-5 py-3 max-md:border-0 max-md:px-0 max-md:pt-0">
              <span className="mr-1 text-sm text-muted">Memberships ending within</span>
              {ENDING_DAYS.map((d) => (
                <Link
                  key={d}
                  href={href({ q, filter, days: d })}
                  aria-current={days === d ? "page" : undefined}
                  className={pillClass(days === d, "36")}
                >
                  {d} days
                </Link>
              ))}
            </div>
          )}

          {list.rows.length === 0 ? (
            <p className="px-5 py-12 text-center text-muted">No member matches that search.</p>
          ) : (
            <>
            <StackList>
              {list.rows.map((row) => (
                <StackCard
                  key={row.id}
                  title={
                    <Link href={rowHref(row.id)} className="hover:underline">
                      {row.name}
                    </Link>
                  }
                  chip={<StatusBadge tone={STATUS_TONE[row.status]}>{row.status}</StatusBadge>}
                  detail={`${row.code} · ${row.planName ?? "No plan"}`}
                  left={<EndsCell row={row} today={today} />}
                  right={<DuesCell dues={row.dues} />}
                />
              ))}
            </StackList>
            <div className="hidden overflow-x-auto px-5 md:block">
              <table className={cx(table.table, "min-w-[860px] table-fixed")}>
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[15%]" />
                  <col className="w-[11%]" />
                  <col className="w-[17%]" />
                  <col className="w-[12%]" />
                  <col className="w-[17%]" />
                </colgroup>
                <thead>
                  <tr>
                    {["Member", "Phone", "Plan", "Ends", "Status", "Dues"].map((h) => (
                      <th key={h} className={table.th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((row) => (
                    <tr key={row.id} className={table.tr}>
                      <td className={table.td}>
                        <div className="flex items-center gap-3">
                          <Avatar name={row.name} />
                          <div className="min-w-0">
                            <Link href={rowHref(row.id)} className="block truncate font-medium hover:underline">
                              {row.name}
                            </Link>
                            <p className="text-[13px] text-muted">{row.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className={cx(table.td, "num whitespace-nowrap")}>{row.phone}</td>
                      <td className={cx(table.td, "truncate")}>{row.planName ?? "None"}</td>
                      <td className={table.td}>
                        <EndsCell row={row} today={today} />
                      </td>
                      <td className={table.td}>
                        <StatusBadge tone={STATUS_TONE[row.status]}>{row.status}</StatusBadge>
                      </td>
                      <td className={table.td}>
                        <DuesCell dues={row.dues} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-[13.5px] text-muted max-md:px-0">
            <span>
              Showing {list.rows.length} of {list.total} {list.total === 1 ? "member" : "members"}
            </span>
            {list.pageCount > 1 && (
              <span className="flex items-center gap-2">
                {list.page > 1 ? (
                  <Link href={href({ q, filter, page: list.page - 1 })} className={pillClass(false, "36")}>
                    Previous
                  </Link>
                ) : null}
                <span>
                  Page {list.page} of {list.pageCount}
                </span>
                {list.page < list.pageCount ? (
                  <Link href={href({ q, filter, page: list.page + 1 })} className={pillClass(false, "36")}>
                    Next
                  </Link>
                ) : null}
              </span>
            )}
          </div>
        </Card>
      </PageBody>
    </>
  );
}
