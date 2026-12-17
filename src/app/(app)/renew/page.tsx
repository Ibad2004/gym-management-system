import { requireUser } from "@/lib/auth/guard";
import { MembersList, type MembersListParams } from "@/components/members-list";

export const metadata = { title: "Renew and pay · Gym" };

export default async function RenewPickPage({ searchParams }: { searchParams: Promise<MembersListParams> }) {
  await requireUser("members");
  return <MembersList mode="renew" params={await searchParams} />;
}
