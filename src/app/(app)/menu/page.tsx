import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import { menuFor } from "@/lib/auth/permissions";
import { logoutAction } from "@/app/actions/auth";
import { PageBody, PageHeader } from "@/components/ui";

export const metadata = { title: "Menu · Gym" };

const ROW = "flex h-12 w-full items-center justify-between px-4 text-[0.9375rem] hover:bg-btn-hover";

/** The phone Menu tab: a light page with the places that have no bottom tab. */
export default async function MenuPage() {
  const { user } = await requireUser("dashboard");
  // Management items come from the role's sidebar menu, so only the Admin sees them.
  const management = menuFor(user.role).filter((i) => i.group === "Management");

  return (
    <>
      <PageHeader title="Menu" subtitle={`${user.name} · ${user.role}`} />
      <PageBody className="space-y-5">
        {management.length > 0 && (
          <section>
            <h2 className="mb-1.5 text-[0.8125rem] font-medium text-muted">Management</h2>
            <ul className="divide-y divide-line-soft overflow-hidden rounded-[0.875rem] border border-line bg-white">
              {management.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className={ROW}>
                    {i.label}
                    <span aria-hidden className="text-muted">
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="mb-1.5 text-[0.8125rem] font-medium text-muted">Account</h2>
          <ul className="divide-y divide-line-soft overflow-hidden rounded-[0.875rem] border border-line bg-white">
            <li>
              <Link href="/account" className={ROW}>
                My account
                <span aria-hidden className="text-muted">
                  ›
                </span>
              </Link>
            </li>
            <li>
              <form action={logoutAction}>
                <button className={ROW + " text-left"}>Log out</button>
              </form>
            </li>
          </ul>
        </section>
      </PageBody>
    </>
  );
}
