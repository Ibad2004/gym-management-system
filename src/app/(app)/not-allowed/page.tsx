import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { Card, PageBody, PageHeader } from "@/components/ui";

export const metadata = { title: "Not allowed · Gym" };

export default async function NotAllowedPage() {
  const { user } = await requireUser("dashboard");
  const back = (
    <Card className="max-w-md">
      <Link href="/" className="inline-flex h-11 items-center text-[0.9375rem] underline underline-offset-4">
        Back to the dashboard
      </Link>
    </Card>
  );
  // Members have no top bar to hold the title, so the page draws its own.
  if (user.role === "Member") {
    return (
      <>
        <h1 className="text-2xl font-semibold">Not allowed</h1>
        <p className="mt-1 mb-4 text-sm text-muted">Your role cannot open that page</p>
        {back}
      </>
    );
  }
  return (
    <>
      <PageHeader title="Not allowed" subtitle="Your role cannot open that page" />
      <PageBody>{back}</PageBody>
    </>
  );
}
