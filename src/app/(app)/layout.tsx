import { requireUser } from "@/lib/auth/guard";
import { menuFor, phoneTabsFor } from "@/lib/auth/permissions";
import { BottomBar, PhoneBars, Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Every signed-in role may see the shell; each page checks its own area as well.
  const { user } = await requireUser("dashboard");

  // Members use their own phone: no sidebar or top bar, one narrow column and three tabs.
  if (user.role === "Member") {
    return (
      <>
        <main className="mx-auto w-full max-w-[30rem] px-5 pt-5 pb-[5.5rem]">{children}</main>
        <BottomBar tabs={phoneTabsFor(user.role)} />
      </>
    );
  }

  return (
    <div className="md:flex">
      <Sidebar items={menuFor(user.role)} user={{ name: user.name, role: user.role }} />
      <PhoneBars tabs={phoneTabsFor(user.role)} role={user.role} />
      <main className="min-w-0 flex-1 max-md:pt-[3.25rem] max-md:pb-[4.75rem] md:ml-[15.5rem] md:h-screen md:overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
