import type { ComponentProps, ReactNode } from "react";

function cx(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "danger";

const BUTTON: Record<ButtonVariant, string> = {
  // Volt is reserved for the single main action of a screen.
  primary: "bg-volt text-ink hover:brightness-95",
  secondary: "bg-white text-ink border border-ink/80 hover:bg-page",
  danger: "bg-white text-bad-fg border border-bad-fg/60 hover:bg-bad-bg",
};

export function Button({
  variant = "secondary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex h-11 items-center justify-center rounded-lg px-4 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
        BUTTON[variant],
        className,
      )}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const CONTROL =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-[15px] text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} className={cx(CONTROL, className)} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select {...props} className={cx(CONTROL, "pr-8", className)} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cx("rounded-2xl border border-line bg-white p-5", className)} />;
}

export type Tone = "ok" | "bad" | "warn" | "neutral";

const BADGE: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok-fg",
  bad: "bg-bad-bg text-bad-fg",
  warn: "bg-warn-bg text-warn-fg",
  neutral: "bg-neutral-bg text-neutral-fg",
};

/** Status is always a word plus a colour. */
export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium", BADGE[tone])}>
      {children}
    </span>
  );
}

export function Alert({ tone, children }: { tone: "bad" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tone === "bad" ? "alert" : "status"}
      className={cx("rounded-lg px-3 py-2.5 text-sm", tone === "bad" ? BADGE.bad : BADGE.ok)}
    >
      {children}
    </p>
  );
}

export function PageHeader({ title, subtitle, aside }: { title: string; subtitle?: string; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {aside}
    </div>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={cx("font-display text-2xl font-semibold tracking-tight", light ? "text-white" : "text-ink")}>
      Gym<span className="ml-0.5 inline-block h-2 w-2 rounded-full bg-volt" aria-hidden />
    </span>
  );
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Karachi",
});

export function formatDateTime(d: Date): string {
  return DATE_TIME.format(d);
}
