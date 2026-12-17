"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { initials, Logo } from "./ui";
import type { MenuItem } from "@/lib/auth/permissions";

const ICONS: Record<string, React.ReactNode> = {
  grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
  shield: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />,
  list: <path d="M4 6h16M4 10h12M4 14h16M4 18h9" />,
  user: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6" />,
};

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar({ items, user }: { items: MenuItem[]; user: { name: string; role: string } }) {
  const pathname = usePathname();
  const groups = [...new Set(items.map((i) => i.group))];

  return (
    <aside className="flex w-full flex-col bg-ink text-white md:fixed md:inset-y-0 md:w-60">
      <div className="px-6 pt-6 pb-4">
        <Logo light />
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        {groups.map((group) => (
          <div key={group} className="mb-3">
            <p className="px-3 pt-3 pb-2 text-xs font-medium text-white/50">{group}</p>
            <ul className="space-y-1">
              {items
                .filter((i) => i.group === group)
                .map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={
                          "flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition " +
                          (active ? "bg-volt font-medium text-ink" : "text-white/85 hover:bg-ink-soft")
                        }
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="h-5 w-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          aria-hidden
                        >
                          {ICONS[item.icon]}
                        </svg>
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t border-white/10 px-5 py-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-soft text-xs font-semibold">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="text-xs text-white/60">{user.role}</p>
        </div>
        <form action={logoutAction}>
          <button className="h-11 px-1 text-sm text-white/85 underline underline-offset-4 hover:text-white">
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
