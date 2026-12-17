import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";
import { AuthTitle } from "@/components/auth-title";

export const metadata = { title: "Choose a new password · Gym" };

// Public page: the single-use token in the link is the proof.
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      {token ? (
        <>
          <AuthTitle title="Choose a new password" sub="This link works once." />
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <AuthTitle
          title="Choose a new password"
          sub={
            <>
              This link is not complete.{" "}
              <Link href="/forgot-password" className="text-ink underline underline-offset-4">
                Ask for a new one
              </Link>
              .
            </>
          }
        />
      )}
    </>
  );
}
