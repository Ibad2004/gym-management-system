import { requireUser } from "@/lib/auth/guard";
import { MembersList, type MembersListParams } from "@/components/members-list";

export const metadata = { title: "Members · Gym" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<MembersListParams> }) {
  await requireUser("members");
  return <MembersList params={await searchParams} />;
}
