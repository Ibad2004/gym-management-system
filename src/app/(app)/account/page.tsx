import { requireUser } from "@/lib/auth/guard";
import { Button, Card, PageBody, PageHeader } from "@/components/ui";
import { logoutAction } from "@/app/actions/auth";
import { ChangePasswordForm } from "@/components/auth-forms";
import { MemberAccount } from "@/components/member-account";

export const metadata = { title: "My account · Gym" };

export default async function AccountPage() {
  const { user } = await requireUser("account");
  if (user.role === "Member") return <MemberAccount userId={user.id} />;
  return (
    <>
      <PageHeader title="My account" subtitle={`${user.name} · ${user.role}`} />
      <PageBody>
        <Card className="max-w-md">
          <h2 className="mb-4 text-lg font-semibold">Change password</h2>
          <ChangePasswordForm />
        </Card>
        {/* On a phone the sidebar is hidden; roles without a Menu tab log out here. */}
        <form action={logoutAction} className="mt-5 md:hidden">
          <Button type="submit" variant="ghost" className="w-full">
            Log out
          </Button>
        </form>
      </PageBody>
    </>
  );
}
