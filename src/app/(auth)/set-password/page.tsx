import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { SetPasswordForm } from "@/components/auth-forms";
import { AuthTitle } from "@/components/auth-title";

export const metadata = { title: "Set your password · Gym" };

export default async function SetPasswordPage() {
  const { user } = await requireUser("account", { duringPasswordSetup: true });
  if (!user.mustChangePassword) redirect("/");

  return (
    <>
      <AuthTitle
        title="Set your password"
        sub={`Welcome, ${user.name}. Replace the one-time password with your own before you continue.`}
      />
      <SetPasswordForm />
    </>
  );
}
