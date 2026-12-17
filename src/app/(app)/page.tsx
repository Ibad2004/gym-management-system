import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { homeFor } from "@/lib/auth/permissions";
import { getMemberHome } from "@/lib/members/queries";
import { STATUS_TONE } from "@/lib/members/status";
import { formatDay, todayInKarachi } from "@/lib/dates";
import { Card, PageBody, PageHeader, StatusBadge } from "@/components/ui";

export const metadata = { title: "Home · Gym" };

async function MemberHome({ userId, name }: { userId: number; name: string }) {
  const home = await getMemberHome(userId, todayInKarachi());
  return (
    <>
      <PageHeader title={`Hello, ${name.split(" ")[0]}`} subtitle="Your membership" />
      <PageBody>
        <Card className="max-w-md">
          {home ? (
            <dl className="grid grid-cols-2 gap-x-5 gap-y-4 text-[15px]">
              <div>
                <dt className="text-[13px] font-medium text-muted">Member ID</dt>
                <dd className="num mt-1 font-medium">{home.member.memberCode}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium text-muted">Status</dt>
                <dd className="mt-1">
                  <StatusBadge tone={STATUS_TONE[home.status]}>{home.status}</StatusBadge>
                </dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium text-muted">Plan</dt>
                <dd className="mt-1">{home.latest?.plan.name ?? "None"}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium text-muted">Ends on</dt>
                <dd className="mt-1">{home.latest ? formatDay(home.latest.endDate) : "None"}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-muted">No membership is linked to this account yet. Ask the front desk.</p>
          )}
        </Card>
      </PageBody>
    </>
  );
}

export default async function HomePage() {
  const { user } = await requireUser("dashboard");
  if (homeFor(user.role) !== "/") redirect(homeFor(user.role));
  if (user.role === "Member") return <MemberHome userId={user.id} name={user.name} />;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Welcome back" />
      <PageBody>
        <Card className="max-w-md">
          <h2 className="text-lg font-semibold">Hello, {user.name.split(" ")[0]}</h2>
          <p className="mt-1 text-sm text-muted">Signed in as {user.role}.</p>
        </Card>
      </PageBody>
    </>
  );
}
