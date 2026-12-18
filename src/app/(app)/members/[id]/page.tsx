import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { getMemberProfile, listActiveTrainers } from "@/lib/members/queries";
import { STATUS_TONE, daysLeftInclusive } from "@/lib/members/status";
import { daysBetween, formatDay, fromDbDate, todayInKarachi } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import {
  Avatar,
  Card,
  PageBody,
  PageHeader,
  StackCard,
  StackList,
  StatusBadge,
  buttonClass,
  cx,
  formatDateTime,
  table,
} from "@/components/ui";
import { ProfileActions, TrainerPicker } from "@/components/member-actions";
import { PrintButton, ReceiptView } from "@/components/receipt";
import { ReverseForm } from "@/components/payment-forms";
import { getReceipt } from "@/lib/payments";
import { canAccess } from "@/lib/auth/permissions";
import { attendanceOf } from "@/lib/checkin";
import { VisitList } from "@/components/attendance";
import { SavedToast } from "@/components/toast";

export const metadata = { title: "Member · Gym" };

const METHOD = { CASH: "Cash", BANK_TRANSFER: "Bank transfer" } as const;

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
      <div className="mt-1 text-[0.9375rem] break-words">{children}</div>
    </div>
  );
}

export default async function MemberProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; receipt?: string; reverse?: string }>;
}) {
  const { user } = await requireUser("members");
  const isAdmin = canAccess(user.role, "reversals");
  const sp = await searchParams;
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const today = todayInKarachi();
  const [profile, trainers] = await Promise.all([getMemberProfile(id, today), listActiveTrainers()]);
  if (!profile) notFound();
  const { member, latest, status, paid, dues, payments } = profile;
  const visits = await attendanceOf(member.id);
  const own = (raw?: string) => payments.find((p) => String(p.id) === raw);
  const receipt = own(sp.receipt) ? await getReceipt(Number(sp.receipt)) : null;
  // Only an Admin sees the reverse card; the server action checks the role again.
  const toReverse = isAdmin ? own(sp.reverse) : undefined;
  const canReverse = (p: (typeof payments)[number]) => isAdmin && p.reversesId === null && !p.reversedBy;
  const profileHref = `/members/${member.id}`;

  let progress = 0;
  let timeLine = "";
  if (latest) {
    const start = fromDbDate(latest.startDate);
    const end = fromDbDate(latest.endDate);
    const total = daysBetween(start, end) + 1;
    progress = Math.min(1, Math.max(0, (daysBetween(start, today) + 1) / total));
    const left = daysLeftInclusive(latest.endDate, today);
    timeLine =
      status === "Inactive"
        ? "Deactivated by staff"
        : left > 0
          ? `${left} ${left === 1 ? "day" : "days"} left`
          : `Expired ${-left + 1} ${-left + 1 === 1 ? "day" : "days"} ago`;
  }

  return (
    <>
      <PageHeader title={member.user.name} subtitle={`Member ${member.memberCode}`} />
      <PageBody>
        {sp.saved === "1" && <SavedToast message="Changes saved." />}
        <ProfileActions
          memberId={member.id}
          name={member.user.name}
          isActive={member.isActive}
          hasEmail={Boolean(member.user.email)}
          dues={latest ? dues : 0}
        />

        {receipt && (
          <Card className="mb-5">
            <ReceiptView
              r={receipt}
              variant="card"
              actions={
                <>
                  <PrintButton />
                  <Link href={profileHref} className={buttonClass("ghost") + " w-full md:w-auto"}>
                    Close
                  </Link>
                </>
              }
            />
          </Card>
        )}
        {toReverse && canReverse(toReverse) && (
          <ReverseForm
            paymentId={toReverse.id}
            receiptNo={toReverse.receiptNo}
            amount={toReverse.amountPkr}
            closeHref={profileHref}
          />
        )}

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_1.5fr]">
          <div className="space-y-5">
            <Card>
              <div className="flex items-center gap-4">
                <Avatar name={member.user.name} size={64} />
                <div className="min-w-0">
                  <h2 className="truncate text-[1.625rem] leading-tight font-semibold">{member.user.name}</h2>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge tone={STATUS_TONE[status]}>{status}</StatusBadge>
                    <span className="text-sm text-muted">{member.memberCode}</span>
                  </div>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4">
                <Labelled label="Phone">
                  <span className="num">{member.user.phone}</span>
                </Labelled>
                <Labelled label="Email">{member.user.email ?? <span className="text-muted">Not given</span>}</Labelled>
                <Labelled label="Emergency contact">
                  {member.emergencyContact ?? <span className="text-muted">Not given</span>}
                </Labelled>
                <Labelled label="Trainer">
                  <TrainerPicker memberId={member.id} current={member.trainer} trainers={trainers} />
                </Labelled>
              </div>
            </Card>

            <Card>
              <p className="text-[0.8125rem] font-medium text-muted">Current membership</p>
              {latest ? (
                <>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-[1.625rem] leading-tight font-semibold">{latest.plan.name}</h3>
                    <span className="text-sm text-muted">
                      {formatDay(latest.startDate)} to {formatDay(latest.endDate)}
                    </span>
                  </div>
                  <div
                    className="mt-4 h-2 overflow-hidden rounded-full bg-line-soft"
                    role="progressbar"
                    aria-label="Time used"
                    aria-valuenow={Math.round(progress * 100)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full rounded-full bg-ink" style={{ width: `${progress * 100}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-muted">{timeLine}</p>
                  <div className="mt-4 text-[0.9375rem]">
                    <div className="flex items-center justify-between border-t border-line-soft py-2.5">
                      <span>Price saved with this membership</span>
                      <span className="num font-medium whitespace-nowrap">{formatPkr(latest.priceAtPurchase)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-line-soft py-2.5">
                      <span>Paid</span>
                      <span className="num font-medium whitespace-nowrap">{formatPkr(paid)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-line-soft py-2.5">
                      <span>Dues</span>
                      {dues > 0 ? <StatusBadge tone="warn">{formatPkr(dues)}</StatusBadge> : <StatusBadge tone="neutral">None</StatusBadge>}
                    </div>
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted">No membership.</p>
              )}
            </Card>
          </div>

          <div className="space-y-5">
            <Card className="max-md:border-0 max-md:bg-transparent max-md:p-0">
              <h2 className="mb-2 text-lg font-semibold">Payments</h2>
              {payments.length === 0 ? (
                <p className="text-sm text-muted">No payments yet.</p>
              ) : (
                <>
                <StackList>
                  {payments.map((p) => (
                    <StackCard
                      key={p.id}
                      title={<span className="num">{p.receiptNo}</span>}
                      chip={<span className={cx("num font-medium", p.amountPkr < 0 && "text-bad-fg")}>{formatPkr(p.amountPkr)}</span>}
                      detail={`${formatDateTime(p.paidAt)} · ${METHOD[p.method]} · ${p.recorder.name.split(" ")[0]}`}
                      left={
                        <span className="flex gap-4">
                          <Link href={`${profileHref}?receipt=${p.id}`} className="underline underline-offset-4">
                            Receipt
                          </Link>
                          {canReverse(p) && (
                            <Link href={`${profileHref}?reverse=${p.id}`} className="text-bad-fg underline underline-offset-4">
                              Reverse
                            </Link>
                          )}
                        </span>
                      }
                    />
                  ))}
                </StackList>
                <div className="hidden overflow-x-auto md:block">
                  <table className={cx(table.table, "min-w-[32.5rem] table-fixed")}>
                    <colgroup>
                      <col className="w-[20%]" />
                      <col className="w-[20%]" />
                      <col className="w-[18%]" />
                      <col className="w-[16%]" />
                      <col className="w-[12%]" />
                      <col className="w-[14%]" />
                    </colgroup>
                    <thead>
                      <tr>
                        {["Receipt", "Date", "Amount", "Method", "By", ""].map((h, i) => (
                          <th key={i} className={table.th}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id} className={table.tr}>
                          <td className={cx(table.td, "num")}>{p.receiptNo}</td>
                          <td className={table.td}>{formatDateTime(p.paidAt)}</td>
                          <td className={cx(table.td, "num", p.amountPkr < 0 && "text-bad-fg")}>{formatPkr(p.amountPkr)}</td>
                          <td className={table.td}>{METHOD[p.method]}</td>
                          <td className={cx(table.td, "truncate")}>{p.recorder.name.split(" ")[0]}</td>
                          <td className={table.td}>
                            <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                              <Link href={`${profileHref}?receipt=${p.id}`} className="underline underline-offset-4 hover:text-muted">
                                Receipt
                              </Link>
                              {canReverse(p) && (
                                <Link
                                  href={`${profileHref}?reverse=${p.id}`}
                                  className="text-bad-fg underline underline-offset-4 hover:opacity-80"
                                >
                                  Reverse
                                </Link>
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </Card>
            <Card>
              <h2 className="mb-2 text-lg font-semibold">Attendance</h2>
              <VisitList rows={visits} />
            </Card>
          </div>
        </div>
      </PageBody>
    </>
  );
}
