import { requireUser } from "@/lib/auth/guard";
import { listPlansWithCounts } from "@/lib/plans";
import { PageBody, PageHeader } from "@/components/ui";
import { PlansBoard } from "@/components/plans-board";

export const metadata = { title: "Plans · Gym" };

export default async function PlansPage() {
  await requireUser("plans");
  const plans = await listPlansWithCounts();
  return (
    <>
      <PageHeader title="Plans" subtitle="Create and price the plans members can buy" />
      <PageBody>
        <PlansBoard plans={plans} />
      </PageBody>
    </>
  );
}
