import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { homeFor } from "@/lib/auth/permissions";
import { MemberHome } from "@/components/member-home";

export const metadata = { title: "Home · Gym" };

/** The start page: members stay here, staff are sent to their own first page. */
export default async function HomePage() {
  const { user } = await requireUser("dashboard");
  if (user.role !== "Member") redirect(homeFor(user.role));
  return <MemberHome userId={user.id} name={user.name} />;
}
