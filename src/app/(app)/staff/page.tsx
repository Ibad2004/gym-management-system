import { requireUser } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { Card, PageHeader, StatusBadge, initials, type Tone } from "@/components/ui";
import { CreateStaffForm, RoleForm, ActiveForm } from "@/components/staff-forms";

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
      <PageHeader title="Staff and roles" subtitle="Create staff accounts, change roles, deactivate access." />
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Card className="self-start">
          <h2 className="text-lg font-semibold">Add staff</h2>
          <p className="mt-1 mb-4 text-sm text-muted">They get a one-time password and set their own at first login.</p>
          <CreateStaffForm />
        </Card>

        <Card className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[15px]">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Role</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {staff.map((u) => {
                  const s = status(u);
                  return (
                    <tr key={u.id}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">
                            {initials(u.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium">
                              {u.name}
                              {u.id === me.id && <span className="ml-1.5 text-sm font-normal text-muted">(you)</span>}
                            </p>
                            <p className="truncate text-sm text-muted">{u.email ?? u.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <RoleForm userId={u.id} role={u.role} disabled={!u.isActive} />
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <ActiveForm userId={u.id} isActive={u.isActive} name={u.name} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
