import { requireUser } from "@/lib/auth/guard";
import { Card, PageHeader } from "@/components/ui";
import { ChangePasswordForm } from "@/components/auth-forms";

export const metadata = { title: "My account · Gym" };

export default async function AccountPage() {
  const { user } = await requireUser("account");
  return (
    <>
      <PageHeader title="My account" subtitle={`${user.name} · ${user.role}`} />
      <Card className="max-w-md">
        <h2 className="mb-4 text-lg font-semibold">Change password</h2>
        <ChangePasswordForm />
      </Card>
    </>
  );
}
