import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { SetPasswordForm } from "@/components/auth-forms";

export const metadata = { title: "Set your password · Gym" };

export default async function SetPasswordPage() {
  const { user } = await requireUser("account", { duringPasswordSetup: true });
  if (!user.mustChangePassword) redirect("/");

  return (
    <>
      <h1 className="text-2xl font-semibold">Set your password</h1>
      <p className="mt-1 mb-6 text-muted">
        Welcome, {user.name}. Replace the one-time password with your own before you continue.
      </p>
      <SetPasswordForm />
    </>
  );
}
