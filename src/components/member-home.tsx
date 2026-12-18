import { logoutAction } from "@/app/actions/auth";
import { formatDay, fromDbDate, todayInKarachi, daysBetween } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import { STATUS_TONE, daysLeftInclusive } from "@/lib/members/status";
import { memberOverview, qrSvg } from "@/lib/member-app";
import { ResultChip } from "./attendance";
import { Card, Logo, StatusBadge, formatDateTime } from "./ui";

function days(n: number) {
  return `${n} ${n === 1 ? "day" : "days"}`;
}

export async function MemberHome({ userId, name }: { userId: number; name: string }) {
  const today = todayInKarachi();
  const home = await memberOverview(userId, today);

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <Logo />
        <form action={logoutAction}>
          <button className="h-11 text-[0.9375rem] underline underline-offset-4">Log out</button>
        </form>
      </div>
      <p className="text-sm text-muted">Hello</p>
      <h1 className="text-2xl leading-tight font-semibold break-words">{name}</h1>
      {!home ? (
        <Card className="mt-4">
          <p className="text-sm text-muted">No membership is linked to this account yet. Ask the front desk.</p>
        </Card>
      ) : (
        <Details home={home} today={today} />
      )}
    </>
  );
}

async function Details({ home, today }: { home: NonNullable<Awaited<ReturnType<typeof memberOverview>>>; today: string }) {
  const { member, latest, status, dues, lastEntry } = home;
  const start = latest ? fromDbDate(latest.startDate) : null;
  const left = latest ? daysLeftInclusive(latest.endDate, today) : 0;
  const svg = await qrSvg(member.qrToken);

  return (
    <div className="space-y-4">
      <p className="num text-sm text-muted">{member.memberCode}</p>

      <div className="rounded-[0.875rem] bg-ink p-5 text-side-text">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge tone={STATUS_TONE[status]}>{status}</StatusBadge>
          <span className="text-sm">{latest?.plan.name ?? "No plan"}</span>
        </div>
        {latest && (
          <>
            <p className="mt-4 text-sm text-tab-muted">Ends on</p>
            <p className="num mt-1 text-[2rem] leading-tight font-semibold text-volt">{formatDay(latest.endDate)}</p>
            <p className="mt-2 text-sm">
              {left > 0 ? `${days(left)} left` : `Expired ${days(daysBetween(fromDbDate(latest.endDate), today))} ago`}
            </p>
            <p className="mt-1 text-[0.8125rem] text-tab-muted">
              {start! > today ? "Next period starts" : "Started"} {formatDay(start!)}
            </p>
          </>
        )}
      </div>

      <Card className="text-center">
        <p className="text-sm text-muted">Show this at the door</p>
        {status !== "Active" && (
          <p className="mt-2 rounded-[0.625rem] bg-bad-bg px-3 py-2 text-sm text-bad-fg">
            {status === "Inactive"
              ? "Your membership is deactivated. Ask the front desk."
              : "Your membership has expired. Renew at the front desk to enter."}
          </p>
        )}
        <div
          role="img"
          aria-label={`Your QR code, member ${member.memberCode}`}
          className="mx-auto mt-3 w-full max-w-[16rem] min-w-[13.75rem] bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          // Drawn on the server from the member's own token.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="num mt-2 text-[0.9375rem] text-muted">{member.memberCode}</p>
      </Card>

      {dues > 0 && (
        <Card className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Dues</h2>
            <p className="text-[0.8125rem] text-muted">Pay at the front desk</p>
          </div>
          <StatusBadge tone="warn">{formatPkr(dues)}</StatusBadge>
        </Card>
      )}

      <Card>
        <h2 className="text-lg font-semibold">Latest visit</h2>
        {lastEntry ? (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="num text-[0.9375rem]">{formatDateTime(lastEntry.checkedAt)}</span>
            <ResultChip result="Entered" />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">No visits yet.</p>
        )}
      </Card>
    </div>
  );
}
