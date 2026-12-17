import { daysBetween, fromDbDate } from "@/lib/dates";

export type MemberStatus = "Active" | "Expired" | "Inactive";

/**
 * Status is never stored. Inactive when staff deactivated the member;
 * Expired when today is after the end date of the latest membership;
 * otherwise Active. Entry is still allowed on the end date itself.
 */
export function memberStatus(isActive: boolean, latestEndDate: Date | string | null, today: string): MemberStatus {
  if (!isActive) return "Inactive";
  if (!latestEndDate) return "Expired";
  const end = typeof latestEndDate === "string" ? latestEndDate : fromDbDate(latestEndDate);
  return today > end ? "Expired" : "Active";
}

/** Dues are never stored: price saved with the membership minus all its payments (reversals are negative). */
export function duesOf(priceAtPurchase: number, payments: { amountPkr: number }[]): number {
  return priceAtPurchase - payments.reduce((sum, p) => sum + p.amountPkr, 0);
}

/** Days left including today, e.g. 29 when the end date is 28 days away. */
export function daysLeftInclusive(endDate: Date, today: string): number {
  return daysBetween(today, fromDbDate(endDate)) + 1;
}

export const STATUS_TONE = { Active: "ok", Expired: "bad", Inactive: "neutral" } as const;
