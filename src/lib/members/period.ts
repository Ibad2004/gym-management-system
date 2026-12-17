import { addDays } from "@/lib/dates";

/**
 * The new period of a renewal. While the latest membership has not ended, the new one
 * starts the day after its end date, so no paid day is lost; otherwise it starts today.
 * Pure, so the renew screen can show the same dates before saving.
 */
export function renewalPeriod(latestEnd: string | null, today: string, days: number) {
  const stillActive = latestEnd !== null && latestEnd >= today;
  const start = stillActive ? addDays(latestEnd, 1) : today;
  return { stillActive, start, end: addDays(start, days - 1) };
}
