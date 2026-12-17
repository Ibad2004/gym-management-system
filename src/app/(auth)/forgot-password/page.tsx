import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata = { title: "Forgot password · Gym" };

// Public page.
export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Forgot password</h1>
      <p className="mt-1 mb-6 text-muted">
        We will email you a reset link. Accounts without an email: ask the front desk or an Admin.
      </p>
      <ForgotPasswordForm />
    </>
  );
}
