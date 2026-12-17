import { ForgotPasswordForm } from "@/components/auth-forms";
import { AuthTitle } from "@/components/auth-title";

export const metadata = { title: "Forgot password · Gym" };

// Public page.
export default function ForgotPasswordPage() {
  return (
    <>
      <AuthTitle
        title="Forgot password"
        sub="We will email you a reset link. No email on your account? Ask the front desk or an Admin."
      />
      <ForgotPasswordForm />
    </>
  );
}
