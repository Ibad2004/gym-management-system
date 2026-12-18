import { Logo } from "@/components/ui";

const ICON = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const FEATURES = [
  {
    text: "QR check-in at the door",
    // Scanner frame corners with a scan line.
    icon: <path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M7 12h10" />,
  },
  {
    text: "Payments and dues in one place",
    // Receipt with a zigzag bottom edge and lines.
    icon: <path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21zM9 8h6M9 12h6M9 16h3" />,
  },
  {
    text: "Each person sees only what their role allows",
    // Shield with a check mark.
    icon: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5" />,
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[45fr_55fr]">
      <aside className="hidden flex-col justify-between bg-ink px-16 py-14 lg:flex">
        <Logo light />
        <div>
          <p className="font-display text-[clamp(2.75rem,4.2vw,4rem)] leading-[1.05] font-semibold text-white">
            Know who is in.
            <br />
            Know who owes.
          </p>
          <p className="mt-[1.375rem] max-w-[26.25rem] text-[1.0625rem] leading-[1.6] text-side-text">
            Members, payments and check-ins for the front desk, trainers and the owner.
          </p>
          <ul className="mt-[2.125rem] flex flex-col gap-3.5 text-[0.9375rem] text-side-text">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-volt" {...ICON} aria-hidden>
                  {f.icon}
                </svg>
                {f.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[0.8125rem] leading-normal text-side-muted">
          No public sign-up. The gym creates every account.
        </p>
      </aside>
      <main className="flex items-center justify-center bg-page px-5 py-10 lg:p-6">
        <div className="w-full max-w-[35rem]">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <div className="rounded-2xl border border-line bg-white p-7 lg:p-11">{children}</div>
        </div>
      </main>
    </div>
  );
}
