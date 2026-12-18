import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

type ButtonVariant = "default" | "primary" | "ghost" | "danger";

const BUTTON: Record<ButtonVariant, string> = {
  default: "bg-white border-ink text-ink hover:bg-btn-hover",
  // Volt is reserved for the single main action of a screen.
  primary: "bg-volt border-volt text-ink hover:bg-volt-hover hover:border-volt-hover",
  ghost: "bg-white border-ghost text-ink hover:bg-btn-hover",
  // Only for confirming a reversal or a deactivation.
  danger: "bg-bad-fg border-bad-fg text-white hover:opacity-90",
};

/** Button look, also used for links that act as buttons. */
export function buttonClass(variant: ButtonVariant = "default", size: "sm" | "md" | "lg" = "md") {
  return cx(
    "inline-flex items-center justify-center rounded-[0.625rem] border font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[0.9375rem]", lg: "h-[3.25rem] px-5 text-base" }[size],
    BUTTON[variant],
  );
}

export function Button({
  variant = "default",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: "sm" | "md" | "lg" }) {
  return <button {...props} className={cx(buttonClass(variant, size), className)} />;
}

/** "Back to profile" style link above a page's cards. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
      {children}
    </Link>
  );
}

export function Field({
  label,
  hint,
  size = "md",
  children,
}: {
  label: string;
  hint?: ReactNode;
  size?: "md" | "lg";
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className={cx("mb-1.5 block font-medium text-muted", size === "lg" ? "text-sm" : "text-[0.8125rem]")}>
        {label}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const CONTROL =
  "w-full rounded-[0.625rem] border border-field bg-white pl-3.5 text-ink placeholder:text-muted/60 focus:outline-2 focus:outline-offset-1 focus:outline-ink";
const CONTROL_SIZE = { md: "h-11 text-[0.9375rem]", lg: "h-[3.25rem] text-base", xl: "h-12 text-[0.9375rem]" };

export function Input({
  className,
  inputSize = "md",
  endSpace = false,
  ...props
}: ComponentProps<"input"> & { inputSize?: "md" | "lg" | "xl"; endSpace?: boolean }) {
  // endSpace leaves room for a button inside the right end of the field (Show / Hide).
  return (
    <input {...props} className={cx(CONTROL, CONTROL_SIZE[inputSize], endSpace ? "pr-[4.75rem]" : "pr-3.5", className)} />
  );
}

export function Select({ className, compact = false, ...props }: ComponentProps<"select"> & { compact?: boolean }) {
  return <select {...props} className={cx(CONTROL, "pr-8", compact ? "h-9 text-sm" : "h-11 text-[0.9375rem]", className)} />;
}

export function Card({ className, flush = false, ...props }: ComponentProps<"div"> & { flush?: boolean }) {
  return <div {...props} className={cx("rounded-[0.875rem] border border-line bg-white", !flush && "p-5", className)} />;
}

export type Tone = "ok" | "bad" | "warn" | "neutral";

const CHIP: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok-fg",
  bad: "bg-bad-bg text-bad-fg",
  warn: "bg-warn-bg text-warn-fg",
  neutral: "bg-neutral-bg text-neutral-fg",
};

/** Status is always a word plus a colour. */
export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium", CHIP[tone])}>
      {children}
    </span>
  );
}

export function Alert({ tone, children }: { tone: "bad" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tone === "bad" ? "alert" : "status"}
      className={cx("mt-3 rounded-[0.625rem] px-3.5 py-2.5 text-sm", CHIP[tone])}
    >
      {children}
    </p>
  );
}

const TODAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Karachi",
});

/** "Thu 17 Dec 2026" */
export function formatToday(d = new Date()): string {
  return TODAY.format(d).replace(",", "");
}

/**
 * Top bar of a signed-in page: title and sub line on the left, today's date on the right.
 * Below 768px the title moves into the dark phone top bar drawn by the app layout.
 */
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mx-auto flex min-h-[5.25rem] w-full max-w-[100rem] items-center justify-between gap-4 px-5 py-4 max-md:min-h-0 max-md:pt-3 max-md:pb-1 md:px-9">
      <div className="min-w-0">
        <h1 className="text-[1.875rem] leading-tight font-semibold max-md:fixed max-md:top-0 max-md:left-4 max-md:z-40 max-md:max-w-[calc(100vw-8.75rem)] max-md:truncate max-md:text-[1.0625rem] max-md:leading-[3.25rem] max-md:text-white">
          {title}
        </h1>
        {subtitle && <p className="mt-[0.1875rem] text-sm text-muted">{subtitle}</p>}
      </div>
      <span className="hidden shrink-0 rounded-full bg-neutral-bg px-3.5 py-[0.4375rem] text-[0.84375rem] text-muted md:inline-block">
        {formatToday()}
      </span>
    </header>
  );
}

/**
 * Phone view of a table row (below 768px): title with a chip on the right, a detail line,
 * then a bottom line with text on the left and a chip on the right.
 */
export function StackCard({
  title,
  chip,
  detail,
  left,
  right,
  children,
}: {
  title: ReactNode;
  chip?: ReactNode;
  detail?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="rounded-[0.75rem] border border-line bg-white p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-base font-medium break-words">{title}</div>
        {chip && <div className="shrink-0">{chip}</div>}
      </div>
      {detail && <div className="mt-0.5 text-[0.8125rem] break-words text-muted">{detail}</div>}
      {(left || right) && (
        <div className="mt-2.5 flex items-center justify-between gap-3 text-sm">
          <div className="min-w-0">{left}</div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </li>
  );
}

/** List of StackCards, shown only below 768px. */
export function StackList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cx("space-y-2.5 md:hidden", className)}>{children}</ul>;
}

export function PageBody({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cx("mx-auto w-full max-w-[100rem] px-5 pt-1 pb-9 md:px-9", className)} />;
}

export function Logo({ light = false, size = 26 }: { light?: boolean; size?: 22 | 26 }) {
  return (
    <span
      className={cx(
        "inline-flex items-baseline font-display font-semibold tracking-tight",
        size === 22 ? "text-[1.375rem]" : "text-[1.625rem]",
        light ? "text-white" : "text-ink",
      )}
    >
      Gym
      <span className="ml-1 inline-block h-2 w-2 rounded-full bg-volt" aria-hidden />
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

export function Avatar({ name, size = 38, className }: { name: string; size?: 34 | 38 | 60 | 64; className?: string }) {
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-full bg-ink font-medium text-white",
        { 34: "h-[2.125rem] w-[2.125rem] text-xs", 38: "h-[2.375rem] w-[2.375rem] text-[0.8125rem]", 60: "h-[3.75rem] w-[3.75rem] text-base", 64: "h-16 w-16 text-lg" }[size],
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function PersonCell({ name, detail, suffix }: { name: string; detail?: string | null; suffix?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} />
      <div className="min-w-0 max-w-[11.25rem]">
        <p className="truncate font-medium" title={name}>
          {name}
          {suffix}
        </p>
        {detail && (
          <p className="truncate text-[0.8125rem] text-muted" title={detail}>
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}

/** Table classes shared by Staff and Role changes. */
export const table = {
  table: "w-full text-left text-[0.90625rem]",
  th: "border-b border-line px-3.5 py-3 text-[0.8125rem] font-medium text-muted",
  tr: "hover:bg-row-hover",
  td: "border-b border-line-soft p-3.5 align-middle",
};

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

/** Rounded pill used for choices and filters. Selected = ink with white text. */
export function pillClass(selected: boolean, height: "36" | "40" = "40") {
  return cx(
    "inline-flex items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
    height === "40" ? "h-10" : "h-9",
    selected ? "border-ink bg-ink text-white" : "border-ghost bg-white text-ink hover:bg-btn-hover",
  );
}

/** Label used above a group of pills. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return <span className="mb-1.5 block text-[0.8125rem] font-medium text-muted">{children}</span>;
}
