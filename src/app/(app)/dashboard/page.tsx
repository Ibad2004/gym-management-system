import Link from "next/link";
import type { CSSProperties } from "react";
import { requireUser } from "@/lib/auth/guard";
import { dashboard } from "@/lib/dashboard";
import { daysBetween, formatDay, fromDbDate, todayInKarachi } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import { EntryList } from "@/components/attendance";
import { CountUp, Entrance } from "@/components/motion";
import { Avatar, Card, PageBody, PageHeader, StatusBadge, buttonClass, cx, type Tone } from "@/components/ui";

export const metadata = { title: "Dashboard · Gym" };

function Sparkline({ values }: { values: number[] }) {
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const points = values
    .map((v, i) => {
      const x = 1 + (i * 98) / (values.length - 1);
      const y = range === 0 ? 17 : 32 - ((v - low) / range) * 30;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 34" className="h-[2.125rem] w-[6.25rem] shrink-0 text-ink" role="img" aria-label="Last 7 days">
      <polyline className="spark" pathLength={1} points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Kpi({
  label,
  value,
  money,
  line,
  chip,
  tone,
}: {
  label: string;
  value: number;
  money?: boolean;
  line: number[];
  chip: string;
  tone: Tone;
}) {
  return (
    <Card flush className="px-5 py-[1.125rem]">
      <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
      <div className="mt-1.5 flex flex-col items-start gap-1">
        <p className="num text-[2.125rem] leading-tight font-semibold">
          <CountUp value={value} money={money} />
        </p>
        <Sparkline values={line} />
      </div>
      <div className="kpi-chip mt-2">
        <StatusBadge tone={tone}>{chip}</StatusBadge>
      </div>
    </Card>
  );
}

function CheckInChart({ days }: { days: { day: string; count: number }[] }) {
  const most = Math.max(1, ...days.map((d) => d.count));
  return (
    <div className="mt-4">
      <ul className="flex h-44 items-end gap-[0.1875rem] border-b border-line-soft">
        {days.map((d, i) => {
          const tip = `${formatDay(d.day)}: ${d.count} ${d.count === 1 ? "check-in" : "check-ins"}`;
          return (
            <li key={d.day} className="bar-column flex h-full min-w-0 flex-1 items-end" title={tip} aria-label={tip}>
              <span
                className={cx("bar w-full rounded-t-[0.1875rem]", i === days.length - 1 ? "bg-side-muted" : "bg-ink")}
                style={{ height: `${(d.count / most) * 100}%`, "--i": i } as CSSProperties}
              />
            </li>
          );
        })}
      </ul>
      <div className="mt-1.5 flex justify-between gap-2 text-xs text-muted">
        {[days[0]!, days[Math.floor(days.length / 2)]!, days.at(-1)!].map((d) => (
          <span key={d.day}>{formatDay(d.day)}</span>
        ))}
      </div>
    </div>
  );
}

function CardHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-[0.8125rem] text-muted">{note}</p>
    </div>
  );
}

function PersonRow({ name, detail, chip, href, action }: { name: string; detail: string; chip: React.ReactNode; href: string; action: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar name={name} size={34} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-[0.8125rem] text-muted">{detail}</p>
      </div>
      {/* The chip sits under the button on a narrow phone, so the name keeps its room. */}
      <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        {chip}
        <Link href={href} className={buttonClass("ghost", "sm") + " max-md:h-11"}>
          {action}
        </Link>
      </div>
    </li>
  );
}

export default async function DashboardPage() {
  await requireUser("reports");
  const d = await dashboard();
  const today = todayInKarachi();

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Money, members and check-ins at a glance" />
      <PageBody>
        <Entrance className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            <Kpi
              label="Revenue today"
              value={d.revenueToday.amount}
              money
              line={d.revenueToday.line}
              chip={`${d.revenueToday.payments} ${d.revenueToday.payments === 1 ? "payment" : "payments"}`}
              tone="neutral"
            />
            <Kpi
              label="Revenue this month"
              value={d.revenueMonth.amount}
              money
              line={d.revenueMonth.line}
              chip={d.revenueMonth.change}
              tone={d.revenueMonth.change.startsWith("+") ? "ok" : d.revenueMonth.change.startsWith("-") ? "bad" : "neutral"}
            />
            <Kpi
              label="Active members"
              value={d.active.count}
              line={d.active.line}
              chip={`+${d.active.newThisMonth} this month`}
              tone="ok"
            />
            <Kpi
              label="Expired members"
              value={d.expired.count}
              line={d.expired.line}
              chip={`${d.expired.toFollowUp} to follow up`}
              tone={d.expired.toFollowUp > 0 ? "warn" : "neutral"}
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Card>
              <CardHead title="Check-ins per day" note={`Last 30 days · busiest day ${d.busiest}`} />
              <CheckInChart days={d.checkIns} />
            </Card>
            <Card>
              <CardHead title="Today at the door" note={`${d.entriesToday} ${d.entriesToday === 1 ? "entry" : "entries"} so far`} />
              <EntryList entries={d.entries} />
            </Card>
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <Card>
              <CardHead title="Ending soon" note="Renew them before they hit the door" />
              {d.endingSoon.length === 0 ? (
                <p className="text-sm text-muted">No membership ends in the next 14 days.</p>
              ) : (
                <ul className="divide-y divide-line-soft border-t border-line-soft">
                  {d.endingSoon.map((m) => {
                    const end = fromDbDate(m.endDate!);
                    const left = daysBetween(today, end);
                    return (
                      <PersonRow
                        key={m.id}
                        name={m.name}
                        detail={`${m.planName} · ends ${formatDay(end)}`}
                        chip={<StatusBadge tone="warn">{left === 0 ? "today" : `in ${left} ${left === 1 ? "day" : "days"}`}</StatusBadge>}
                        href={`/members/${m.id}/renew`}
                        action="Renew"
                      />
                    );
                  })}
                </ul>
              )}
            </Card>
            <Card>
              <CardHead
                title="Unpaid dues"
                note={`${formatPkr(d.dues.total)} across ${d.dues.members} ${d.dues.members === 1 ? "member" : "members"}`}
              />
              {d.dues.largest.length === 0 ? (
                <p className="text-sm text-muted">Nobody has dues.</p>
              ) : (
                <ul className="divide-y divide-line-soft border-t border-line-soft">
                  {d.dues.largest.map((m) => (
                    <PersonRow
                      key={m.id}
                      name={m.name}
                      detail={m.planName ?? "No plan"}
                      chip={<StatusBadge tone="warn">{formatPkr(m.dues)}</StatusBadge>}
                      href={`/members/${m.id}/pay`}
                      action="Collect"
                    />
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </Entrance>
      </PageBody>
    </>
  );
}
