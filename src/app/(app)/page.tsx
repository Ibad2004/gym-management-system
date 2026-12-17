import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { menuFor } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Card, PageBody, PageHeader } from "@/components/ui";

export const metadata = { title: "Dashboard · Gym" };

export default async function DashboardPage() {
  const { user } = await requireUser("dashboard");
  const links = menuFor(user.role).filter((item) => item.href !== "/");

  const stats =
    user.role === "Admin"
      ? [
          { label: "Active staff", value: await prisma.user.count({ where: { isActive: true, role: { not: "Member" } } }) },
          { label: "Active Admins", value: await prisma.user.count({ where: { isActive: true, role: "Admin" } }) },
          { label: "Inactive accounts", value: await prisma.user.count({ where: { isActive: false } }) },
        ]
      : [];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Welcome back" />
      <PageBody className="space-y-5">
        <Card>
          <h2 className="text-lg font-semibold">Hello, {user.name.split(" ")[0]}</h2>
          <p className="mt-1 text-sm text-muted">Signed in as {user.role}.</p>
        </Card>
        {stats.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-3">
            {stats.map((s) => (
              <Card key={s.label}>
                <p className="text-[13px] font-medium text-muted">{s.label}</p>
                <p className="num mt-1 text-3xl font-semibold">{s.value}</p>
              </Card>
            ))}
          </div>
        )}
        <Card>
          <h2 className="text-lg font-semibold">Go to</h2>
          <ul className="mt-2">
            {links.map((item) => (
              <li key={item.href} className="border-b border-line-soft last:border-0">
                <Link href={item.href} className="flex h-11 items-center justify-between text-[15px] hover:underline">
                  {item.label}
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </PageBody>
    </>
  );
}
