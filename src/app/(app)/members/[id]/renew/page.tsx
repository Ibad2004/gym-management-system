import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { listActivePlans } from "@/lib/plans";
import { formatDay, fromDbDate, todayInKarachi } from "@/lib/dates";
import { BackLink, PageBody, PageHeader } from "@/components/ui";
import { RenewMember } from "@/components/renew-member";

export const metadata = { title: "Renew and pay · Gym" };

export default async function RenewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("members");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [member, plans] = await Promise.all([
    prisma.member.findUnique({
      where: { id },
      include: {
        user: { select: { name: true } },
        memberships: { orderBy: [{ endDate: "desc" }, { id: "desc" }], take: 1, include: { plan: true } },
      },
    }),
    listActivePlans(),
  ]);
  if (!member) notFound();
  const latest = member.memberships[0] ?? null;
  const current = latest && plans.some((p) => p.id === latest.planId) ? String(latest.planId) : "";
  const detail = latest
    ? `${member.memberCode} · ${latest.plan.name} · ends ${formatDay(latest.endDate)}`
    : `${member.memberCode} · no membership`;

  return (
    <>
      <PageHeader title="Renew and pay" subtitle="Record a payment together with the renewal" />
      <PageBody>
        <div className="mb-4">
          <BackLink href={`/members/${id}`}>Back to profile</BackLink>
        </div>
        <RenewMember
          member={{ id, name: member.user.name, detail }}
          plans={plans.map((p) => ({ id: p.id, name: p.name, pricePkr: p.pricePkr, durationDays: p.durationDays }))}
          latestEnd={latest ? fromDbDate(latest.endDate) : null}
          today={todayInKarachi()}
          defaultPlanId={current}
        />
      </PageBody>
    </>
  );
}
