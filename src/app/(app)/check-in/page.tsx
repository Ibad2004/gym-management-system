import { requireUser } from "@/lib/auth/guard";
import { recentEntries } from "@/lib/checkin";
import { EntryList } from "@/components/attendance";
import { CheckInDesk } from "@/components/check-in";
import { Card, PageBody, PageHeader } from "@/components/ui";

export const metadata = { title: "Check-in · Gym" };

export default async function CheckInPage() {
  await requireUser("checkin");
  const entries = await recentEntries();
  return (
    <>
      <PageHeader title="Check-in" subtitle="Scan the QR code, or type the member ID" />
      <PageBody>
        <CheckInDesk
          recent={
            <Card>
              <h2 className="mb-3 text-lg font-semibold">Recent entries</h2>
              <EntryList entries={entries} />
            </Card>
          }
        />
      </PageBody>
    </>
  );
}
