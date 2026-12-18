import { requireUser } from "@/lib/auth/guard";
import { listActivePlans } from "@/lib/plans";
import { listActiveTrainers } from "@/lib/members/queries";
import { BackLink, PageBody, PageHeader } from "@/components/ui";
import { menuFor } from "@/lib/auth/permissions";
import { RegisterMember } from "@/components/register-member";

export const metadata = { title: "Register member · Gym" };

export default async function RegisterMemberPage() {
  const { user } = await requireUser("members");
  // For the Admin this page has no menu item: it opens from the Members page.
  const fromMembers = !menuFor(user.role).some((i) => i.href === "/members/new");
  const [plans, trainers] = await Promise.all([listActivePlans(), listActiveTrainers()]);
  return (
    <>
      <PageHeader title="Register member" subtitle="Name, phone and plan are required" />
      <PageBody>
        {fromMembers && (
          <div className="mb-4">
            <BackLink href="/members">Back to members</BackLink>
          </div>
        )}
        <RegisterMember
          plans={plans.map((p) => ({ id: p.id, name: p.name, pricePkr: p.pricePkr }))}
          trainers={trainers}
        />
      </PageBody>
    </>
  );
}
