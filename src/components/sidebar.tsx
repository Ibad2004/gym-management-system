"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { initials, Logo } from "./ui";
import type { MenuItem, PhoneTab } from "@/lib/auth/permissions";

const ICONS: Record<string, React.ReactNode> = {
  scan: <path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M7 12h10" />,
  grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
  shield: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />,
  list: <path d="M4 6h16M4 10h12M4 14h16M4 18h9" />,
  user: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6" />,
  users: (
    <path d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-3.6 3.1-6 7-6s7 2.4 7 6M16 3.5a4 4 0 010 7.5M18 15c2.4.6 4 2.6 4 6" />
  ),
  userPlus: <path d="M10 11a4 4 0 100-8 4 4 0 000 8zM3 21c0-3.6 3.1-6 7-6 1.4 0 2.7.3 3.8.8M19 14v7M15.5 17.5h7" />,
  tag: <path d="M3 12V4a1 1 0 011-1h8l9 9-9 9zM7.5 7.5h.01" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
};

function matches(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

/** The most specific matching item is active ("/members/new" over "/members"). */
function activeHref(pathname: string, items: { href: string }[]): string | undefined {
  return items
    .filter((i) => matches(pathname, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function Sidebar({ items, user }: { items: MenuItem[]; user: { name: string; role: string } }) {
  const pathname = usePathname();
  const groups = [...new Set(items.map((i) => i.group))];
  const current = activeHref(pathname, items);

  return (
    <aside className="hidden w-full flex-col bg-ink px-3.5 py-[1.375rem] md:fixed md:inset-y-0 md:flex md:w-[15.5rem]">
      <div className="mb-[1.375rem] ml-3">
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
                  const active = item.href === current;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={
                          "flex h-11 items-center gap-3 rounded-[0.625rem] px-3 text-[0.9375rem] transition-colors " +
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
        <span className="grid h-[2.375rem] w-[2.375rem] shrink-0 place-items-center rounded-full bg-ink-soft text-[0.8125rem] font-medium text-white">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-white">{user.name}</p>
          <p className="text-[0.78125rem] text-side-muted">{user.role}</p>
        </div>
        <form action={logoutAction}>
          <button className="text-[0.8125rem] text-side-text underline underline-offset-4 hover:text-white">
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}

function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      {ICONS[name]}
    </svg>
  );
}

/** The ink bar at the bottom: staff see it below 768px, members on every width. */
export function BottomBar({ tabs, className }: { tabs: PhoneTab[]; className?: string }) {
  const pathname = usePathname();
  // Pages reached from the Menu page (Plans, Staff, My account …) keep Menu lit.
  const current = activeHref(pathname, tabs) ?? tabs.find((t) => t.href === "/menu")?.href;
  return (
    <nav aria-label="Main" className={"fixed inset-x-0 bottom-0 z-30 bg-ink pb-[env(safe-area-inset-bottom)] " + (className ?? "")}>
      <ul className="mx-auto grid max-w-[30rem]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
          const active = t.href === current;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={
                  "flex h-[3.25rem] flex-col items-center justify-center gap-0.5 text-xs " +
                  (active ? "text-volt" : "text-tab-muted hover:text-white")
                }
              >
                <Icon name={t.icon} className="h-[1.375rem] w-[1.375rem]" />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Below 768px: a dark top bar with the role, and the bottom bar with the main places. */
export function PhoneBars({ tabs, role }: { tabs: PhoneTab[]; role: string }) {
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-30 flex h-[3.25rem] items-center justify-end bg-ink px-4 md:hidden">
        <span className="rounded-full bg-ink-soft px-2.5 py-1 text-xs text-side-text">{role}</span>
      </div>
      <BottomBar tabs={tabs} className="md:hidden" />
    </>
  );
}
