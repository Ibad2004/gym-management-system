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
    <aside className="flex w-full flex-col bg-ink px-3.5 py-[22px] md:fixed md:inset-y-0 md:w-[248px]">
      <div className="mb-[22px] ml-3">
        <Logo light size={22} />
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto">
        {groups.map((group) => (
          <div key={group}>
            <p className="mx-3 mt-3.5 mb-1.5 text-xs text-side-muted">{group}</p>
            <ul className="space-y-0.5">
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
                          "flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] transition-colors " +
                          (active ? "bg-ink-soft text-white" : "text-side-text hover:bg-ink-hover hover:text-white")
                        }
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className={"h-5 w-5 " + (active ? "text-volt" : "")}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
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
      <div className="mt-4 flex items-center gap-3 border-t border-ink-soft px-2 pt-3.5">
        <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-ink-soft text-[13px] font-medium text-white">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-white">{user.name}</p>
          <p className="text-[12.5px] text-side-muted">{user.role}</p>
        </div>
        <form action={logoutAction}>
          <button className="text-[13px] text-side-text underline underline-offset-4 hover:text-white">
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
