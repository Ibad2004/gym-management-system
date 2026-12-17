import { requireUser } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { Card, PageHeader, StatusBadge, formatDateTime } from "@/components/ui";

export const metadata = { title: "Role changes · Gym" };

export default async function RoleChangesPage() {
  await requireUser("roleChanges");
  const changes = await prisma.roleChange.findMany({
    orderBy: { changedAt: "desc" },
    take: 200,
    include: { user: { select: { name: true } }, actor: { select: { name: true } } },
  });

  return (
    <>
      <PageHeader title="Role changes" subtitle="Every change of role, newest first." />
      <Card className="p-0">
        {changes.length === 0 ? (
          <p className="p-5 text-muted">No role has been changed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[15px]">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">When</th>
                  <th className="px-3 py-3 font-medium">Person</th>
                  <th className="px-3 py-3 font-medium">Change</th>
                  <th className="px-5 py-3 font-medium">Changed by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {changes.map((c) => (
                  <tr key={c.id}>
                    <td className="num px-5 py-3 whitespace-nowrap">{formatDateTime(c.changedAt)}</td>
                    <td className="px-3 py-3 font-medium">{c.user.name}</td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-2">
                        <StatusBadge tone="neutral">{c.oldRole}</StatusBadge>
                        <span aria-label="to">→</span>
                        <StatusBadge tone="ok">{c.newRole}</StatusBadge>
                      </span>
                    </td>
                    <td className="px-5 py-3">{c.actor.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
