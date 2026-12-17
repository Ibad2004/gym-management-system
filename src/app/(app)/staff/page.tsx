import { requireUser } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { Card, PageBody, PageHeader, PersonCell, StackCard, StackList, StatusBadge, table, type Tone } from "@/components/ui";
import { CreateStaffPanel, StaffActions } from "@/components/staff-forms";

export const metadata = { title: "Staff and roles · Gym" };

export default async function StaffPage() {
  const { user: me } = await requireUser("staff");
  const staff = await prisma.user.findMany({
    where: { role: { not: "Member" } },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
  const now = new Date();

  function status(u: (typeof staff)[number]): { tone: Tone; label: string } {
    if (!u.isActive) return { tone: "neutral", label: "Inactive" };
    if (u.lockedUntil && u.lockedUntil > now) return { tone: "bad", label: "Locked" };
    if (u.mustChangePassword) return { tone: "warn", label: "Invited" };
    return { tone: "ok", label: "Active" };
  }

  return (
    <>
      <PageHeader title="Staff and roles" subtitle="Only the Admin creates accounts and changes roles" />
      <PageBody className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Card className="min-w-0 max-md:border-0 max-md:bg-transparent max-md:p-0">
          <p className="mb-2 text-sm text-muted">
            Only the Admin creates accounts and changes roles. The last Admin can never be removed.
          </p>
          <StackList>
            {staff.map((u) => {
              const s = status(u);
              return (
                <StackCard
                  key={u.id}
                  title={
                    <>
                      {u.name}
                      {u.id === me.id && <span className="ml-1.5 font-normal text-muted">(you)</span>}
                    </>
                  }
                  chip={<StatusBadge tone={s.tone}>{s.label}</StatusBadge>}
                  detail={`${u.role} · ${u.email ?? u.phone ?? ""}`}
                >
                  <div className="mt-3">
                    <StaffActions userId={u.id} role={u.role} isActive={u.isActive} name={u.name} />
                  </div>
                </StackCard>
              );
            })}
          </StackList>
          <div className="hidden overflow-x-auto md:block">
            <table className={table.table + " min-w-[560px]"}>
              <thead>
                <tr>
                  <th className={table.th}>Name</th>
                  <th className={table.th}>Role</th>
                  <th className={table.th}>Status</th>
                  <th className={table.th + " text-right"}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((u) => {
                  const s = status(u);
                  return (
                    <tr key={u.id} className={table.tr}>
                      <td className={table.td}>
                        <PersonCell
                          name={u.name}
                          detail={u.email ?? u.phone}
                          suffix={u.id === me.id && <span className="ml-1.5 font-normal text-muted">(you)</span>}
                        />
                      </td>
                      <td className={table.td}>{u.role}</td>
                      <td className={table.td}>
                        <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
                      </td>
                      <td className={table.td}>
                        <StaffActions userId={u.id} role={u.role} isActive={u.isActive} name={u.name} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <CreateStaffPanel />
      </PageBody>
    </>
  );
}
