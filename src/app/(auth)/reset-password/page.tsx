import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";

export const metadata = { title: "Choose a new password · Gym" };

// Public page: the single-use token in the link is the proof.
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      {token ? (
        <>
          <p className="mt-1 mb-6 text-muted">This link works once.</p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <p className="mt-3 text-muted">
          This link is not complete.{" "}
          <Link href="/forgot-password" className="text-ink underline underline-offset-4">
            Ask for a new one
          </Link>
          .
        </p>
      )}
    </>
  );
}
