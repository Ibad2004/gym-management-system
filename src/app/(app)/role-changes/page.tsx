import { requireUser } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { Card, PageBody, PageHeader, PersonCell, StackCard, StackList, formatDateTime, table } from "@/components/ui";

export const metadata = { title: "Role changes · Gym" };

export default async function RoleChangesPage() {
  await requireUser("roleChanges");
  const changes = await prisma.roleChange.findMany({
    orderBy: { changedAt: "desc" },
    take: 200,
    include: {
      user: { select: { name: true, email: true, phone: true } },
      actor: { select: { name: true } },
    },
  });

  return (
    <>
      <PageHeader title="Role changes" subtitle="Every change is recorded and cannot be edited" />
      <PageBody>
        <Card className="max-md:border-0 max-md:bg-transparent max-md:p-0">
          {changes.length === 0 ? (
            <p className="text-sm text-muted">No role has been changed yet.</p>
          ) : (
            <>
            <StackList>
              {changes.map((c) => (
                <StackCard
                  key={c.id}
                  title={c.user.name}
                  chip={<span className="text-sm font-medium">{c.newRole}</span>}
                  detail={`From ${c.oldRole} · changed by ${c.actor.name}`}
                  left={<span className="num text-muted">{formatDateTime(c.changedAt)}</span>}
                />
              ))}
            </StackList>
            <div className="hidden overflow-x-auto md:block">
              <table className={table.table + " min-w-[42.5rem]"}>
                <thead>
                  <tr>
                    <th className={table.th}>When</th>
                    <th className={table.th}>Changed by</th>
                    <th className={table.th}>Person</th>
                    <th className={table.th}>From</th>
                    <th className={table.th}>To</th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map((c) => (
                    <tr key={c.id} className={table.tr}>
                      <td className={table.td + " num whitespace-nowrap"}>{formatDateTime(c.changedAt)}</td>
                      <td className={table.td}>{c.actor.name}</td>
                      <td className={table.td}>
                        <PersonCell name={c.user.name} detail={c.user.email ?? c.user.phone} />
                      </td>
                      <td className={table.td + " text-muted"}>{c.oldRole}</td>
                      <td className={table.td + " font-medium"}>{c.newRole}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </Card>
      </PageBody>
    </>
  );
}
