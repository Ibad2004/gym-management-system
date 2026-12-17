import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { Card, PageBody, PageHeader } from "@/components/ui";

export const metadata = { title: "Not allowed · Gym" };

export default async function NotAllowedPage() {
  await requireUser("dashboard");
  return (
    <>
      <PageHeader title="Not allowed" subtitle="Your role cannot open that page" />
      <PageBody>
        <Card className="max-w-md">
          <Link href="/" className="inline-flex h-11 items-center text-[15px] underline underline-offset-4">
            Back to the dashboard
          </Link>
        </Card>
      </PageBody>
    </>
  );
}
