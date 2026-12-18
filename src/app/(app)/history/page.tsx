import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { formatDay, todayInKarachi } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import { getMemberHome } from "@/lib/members/queries";
import { attendanceOf } from "@/lib/checkin";
import { METHOD_LABEL } from "@/lib/payments";
import { VisitList } from "@/components/attendance";
import { Card, cx, pillClass } from "@/components/ui";

export const metadata = { title: "History · Gym" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user } = await requireUser("memberApp");
  const visits = (await searchParams).tab === "visits";
  const home = await getMemberHome(user.id, todayInKarachi());
  const rows = home && visits ? await attendanceOf(home.member.id, 100) : [];

  return (
    <>
      <h1 className="text-2xl font-semibold">History</h1>
      <nav aria-label="History" className="my-4 grid grid-cols-2 gap-2">
        {[
          { href: "/history", label: "Payments", on: !visits },
          { href: "/history?tab=visits", label: "Visits", on: visits },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.on ? "page" : undefined}
            className={cx(pillClass(t.on), "h-11! justify-center")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <Card>
        {visits ? (
          <VisitList rows={rows} />
        ) : !home || home.payments.length === 0 ? (
          <p className="text-sm text-muted">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {home.payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className={cx("num font-medium", p.amountPkr < 0 && "text-bad-fg")}>{formatPkr(p.amountPkr)}</p>
                  <p className="text-[0.8125rem] text-muted">
                    {formatDay(todayInKarachi(p.paidAt))} · {METHOD_LABEL[p.method]}
                    {p.amountPkr < 0 && " · Reversal"}
                  </p>
                </div>
                <span className="num shrink-0 text-[0.8125rem] text-muted">{p.receiptNo}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
