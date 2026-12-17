import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { menuFor } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Card, PageHeader } from "@/components/ui";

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
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} subtitle={`Signed in as ${user.role}.`} />
      {stats.length > 0 && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          {stats.map((s) => (
            <Card key={s.label}>
              <p className="text-sm text-muted">{s.label}</p>
              <p className="num mt-1 text-3xl font-semibold">{s.value}</p>
            </Card>
          ))}
        </div>
      )}
      <Card>
        <h2 className="text-lg font-semibold">Go to</h2>
        <ul className="mt-3 divide-y divide-line">
          {links.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex h-11 items-center justify-between hover:underline">
                {item.label}
                <span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
