import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { listActiveTrainers } from "@/lib/members/queries";
import { BackLink, PageBody, PageHeader } from "@/components/ui";
import { EditMember } from "@/components/member-edit";

export const metadata = { title: "Edit member · Gym" };

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("members");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [member, trainers] = await Promise.all([
    prisma.member.findUnique({ where: { id }, include: { user: true } }),
    listActiveTrainers(),
  ]);
  if (!member) notFound();

  return (
    <>
      <PageHeader title="Edit member" subtitle={`${member.memberCode} · ${member.user.name}`} />
      <PageBody>
        <div className="mb-4">
          <BackLink href={`/members/${id}`}>Back to profile</BackLink>
        </div>
        <EditMember
          memberId={id}
          trainers={trainers}
          initial={{
            name: member.user.name,
            phone: member.user.phone ?? "",
            email: member.user.email ?? "",
            emergencyContact: member.emergencyContact ?? "",
            trainerId: member.trainerId ? String(member.trainerId) : "none",
          }}
        />
      </PageBody>
    </>
  );
}
