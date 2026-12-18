/**
 * Date-only helpers. A calendar day is a "YYYY-MM-DD" string; in the database
 * it is a DATE column, which Prisma returns as a Date at 00:00 UTC.
 */

export const GYM_TIME_ZONE = "Asia/Karachi";

const YMD = new Intl.DateTimeFormat("en-CA", {
  timeZone: GYM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Pakistan, e.g. "2026-12-17". */
export function todayInKarachi(now = new Date()): string {
  return YMD.format(now);
}

export function toDbDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

export function fromDbDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(ymd: string, days: number): string {
  const d = toDbDate(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDbDate(d);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toDbDate(b).getTime() - toDbDate(a).getTime()) / 86_400_000);
}

const DISPLAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "14 Jan 2027" */
export function formatDay(value: string | Date): string {
  return DISPLAY.format(typeof value === "string" ? toDbDate(value) : value);
}

/** The moment a Karachi calendar day begins. Pakistan is UTC+5 all year. */
export function dayStart(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+05:00`);
}

const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: GYM_TIME_ZONE });

/** "17:52" in Karachi */
export function formatTime(d: Date): string {
  return TIME.format(d);
}
