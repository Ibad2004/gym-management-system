import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { getMemberProfile } from "@/lib/members/queries";
import { formatDay, todayInKarachi } from "@/lib/dates";
import { BackLink, PageBody, PageHeader } from "@/components/ui";
import { RecordPayment } from "@/components/payment-forms";

export const metadata = { title: "Record payment · Gym" };

export default async function RecordPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("members");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const profile = await getMemberProfile(id, todayInKarachi());
  if (!profile) notFound();
  const { member, latest, paid, dues } = profile;
  if (!latest) redirect(`/members/${id}/renew`);

  return (
    <>
      <PageHeader title="Record payment" subtitle={`${member.memberCode} · ${member.user.name}`} />
      <PageBody>
        <div className="mb-4">
          <BackLink href={`/members/${id}`}>Back to profile</BackLink>
        </div>
        <RecordPayment
          member={{
            id,
            name: member.user.name,
            detail: `${member.memberCode} · ${latest.plan.name} · ends ${formatDay(latest.endDate)}`,
          }}
          price={latest.priceAtPurchase}
          paid={paid}
          dues={dues}
        />
      </PageBody>
    </>
  );
}
