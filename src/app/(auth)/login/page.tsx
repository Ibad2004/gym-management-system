import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/guard";
import { LoginForm } from "@/components/auth-forms";
import { AuthTitle } from "@/components/auth-title";

export const metadata = { title: "Log in · Gym" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  // Public page: an existing session goes straight in.
  if (await getCurrentSession()) redirect("/");
  const { reset } = await searchParams;

  return (
    <>
      <AuthTitle title="Log in" sub="Use your email or phone number." />
      <LoginForm notice={reset ? "Your password has been changed. Log in with the new one." : undefined} />
    </>
  );
}
