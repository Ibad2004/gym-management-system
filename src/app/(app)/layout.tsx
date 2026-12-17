import { requireUser } from "@/lib/auth/guard";
import { menuFor, phoneTabsFor } from "@/lib/auth/permissions";
import { PhoneBars, Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Every signed-in role may see the shell; each page checks its own area as well.
  const { user } = await requireUser("dashboard");

  return (
    <div className="md:flex">
      <Sidebar items={menuFor(user.role)} user={{ name: user.name, role: user.role }} />
      <PhoneBars tabs={phoneTabsFor(user.role)} role={user.role} />
      <main className="min-w-0 flex-1 max-md:pt-[52px] max-md:pb-[76px] md:ml-[248px] md:h-screen md:overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
