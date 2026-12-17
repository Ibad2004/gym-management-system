import { requireUser } from "@/lib/auth/guard";
import { menuFor } from "@/lib/auth/permissions";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Every signed-in role may see the shell; each page checks its own area as well.
  const { user } = await requireUser("dashboard");

  return (
    <div className="md:flex">
      <Sidebar items={menuFor(user.role)} user={{ name: user.name, role: user.role }} />
      <main className="min-w-0 flex-1 px-5 py-6 md:ml-60 md:px-9 md:py-8">{children}</main>
    </div>
  );
}
