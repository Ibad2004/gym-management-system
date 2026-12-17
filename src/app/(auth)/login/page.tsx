import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/guard";
import { LoginForm } from "@/components/auth-forms";

export const metadata = { title: "Log in · Gym" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  // Public page: an existing session goes straight in.
  if (await getCurrentSession()) redirect("/");
  const { reset } = await searchParams;

  return (
    <>
      <h1 className="text-2xl font-semibold">Log in</h1>
      <p className="mt-1 mb-6 text-muted">Use your email or phone number.</p>
      <LoginForm notice={reset ? "Your password has been changed. Log in with the new one." : undefined} />
    </>
  );
}
