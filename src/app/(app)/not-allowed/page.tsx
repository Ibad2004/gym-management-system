import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Not allowed · Gym" };

export default async function NotAllowedPage() {
  await requireUser("dashboard");
  return (
    <>
      <PageHeader title="Not allowed" />
      <Card className="max-w-md">
        <p>Your role cannot open that page.</p>
        <Link href="/" className="mt-3 inline-flex h-11 items-center underline underline-offset-4">
          Back to the dashboard
        </Link>
      </Card>
    </>
  );
}
