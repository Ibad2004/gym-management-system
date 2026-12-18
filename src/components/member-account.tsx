import { logoutAction } from "@/app/actions/auth";
import { memberAccount } from "@/lib/member-app";
import { ChangePasswordForm } from "./auth-forms";
import { Button, Card } from "./ui";

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

export async function MemberAccount({ userId }: { userId: number }) {
  const account = await memberAccount(userId);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Account</h1>
      <div className="space-y-4">
        <Card>
          <dl className="divide-y divide-line-soft text-[0.9375rem]">
            <Line label="Name">{account.name}</Line>
            <Line label="Phone">
              <span className="num">{account.phone}</span>
            </Line>
            <Line label="Trainer">{account.trainer ?? "None"}</Line>
            <Line label="Plan">{account.plan ?? "None"}</Line>
          </dl>
          <p className="mt-2 text-[0.8125rem] text-muted">To change your name or phone, ask the front desk.</p>
        </Card>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Change password</h2>
          <ChangePasswordForm again={false} />
        </Card>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" className="w-full">
            Log out
          </Button>
        </form>
      </div>
    </>
  );
}
