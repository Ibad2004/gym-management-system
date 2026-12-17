import { requireUser } from "@/lib/auth/guard";
import { listActivePlans } from "@/lib/plans";
import { listActiveTrainers } from "@/lib/members/queries";
import { PageBody, PageHeader } from "@/components/ui";
import { RegisterMember } from "@/components/register-member";

export const metadata = { title: "Register member · Gym" };

export default async function RegisterMemberPage() {
  await requireUser("members");
  const [plans, trainers] = await Promise.all([listActivePlans(), listActiveTrainers()]);
  return (
    <>
      <PageHeader title="Register member" subtitle="Name, phone and plan are required" />
      <PageBody>
        <RegisterMember
          plans={plans.map((p) => ({ id: p.id, name: p.name, pricePkr: p.pricePkr }))}
          trainers={trainers}
        />
      </PageBody>
    </>
  );
}
