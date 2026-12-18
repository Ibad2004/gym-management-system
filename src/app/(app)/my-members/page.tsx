import { requireUser } from "@/lib/auth/guard";
import { formatDay, todayInKarachi } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import { STATUS_TONE } from "@/lib/members/status";
import { assignedMembers } from "@/lib/trainer";
import { Avatar, Card, PageBody, PageHeader, StatusBadge } from "@/components/ui";

export const metadata = { title: "My members · Gym" };

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line-soft py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center justify-end gap-2">{children}</dd>
    </div>
  );
}

function daysChip(days: number) {
  if (days < 0) return <StatusBadge tone="bad">expired</StatusBadge>;
  const text = days === 0 ? "today" : `in ${days} ${days === 1 ? "day" : "days"}`;
  return <StatusBadge tone={days <= 7 ? "warn" : "neutral"}>{text}</StatusBadge>;
}

export default async function MyMembersPage() {
  const { user } = await requireUser("myMembers");
  const members = await assignedMembers(user.id);
  return (
    <>
      <PageHeader title="My members" subtitle="Only the members assigned to you. Attendance, dues and expiry dates." />
      <PageBody>
        {members.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">No member is assigned to you yet.</p>
          </Card>
        ) : (
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {members.map((m) => (
              <li key={m.id}>
                <Card>
                  <div className="flex items-center gap-3">
                    <Avatar name={m.name} />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-lg font-semibold">{m.name}</h2>
                      <p className="truncate text-[0.8125rem] text-muted">{m.planName ?? "No plan"}</p>
                    </div>
                    <StatusBadge tone={STATUS_TONE[m.status]}>{m.status}</StatusBadge>
                  </div>
                  <dl className="mt-4 text-[0.9375rem]">
                    <Line label="Visits this month">
                      <span className="num">
                        {m.visitsThisMonth} {m.visitsThisMonth === 1 ? "visit" : "visits"}
                        {m.lastVisit && ` · last ${formatDay(todayInKarachi(m.lastVisit))}`}
                      </span>
                    </Line>
                    <Line label="Ends">
                      {m.endDate ? (
                        <>
                          <span className="num">{formatDay(m.endDate)}</span>
                          {daysChip(m.daysToEnd!)}
                        </>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </Line>
                    <Line label="Dues">
                      {m.dues > 0 ? (
                        <StatusBadge tone="warn">{formatPkr(m.dues)}</StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral">None</StatusBadge>
                      )}
                    </Line>
                  </dl>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </PageBody>
    </>
  );
}
