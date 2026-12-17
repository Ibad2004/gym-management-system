const PKR = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Money is whole rupees. 3000 -> "PKR 3,000" */
export function formatPkr(amount: number): string {
  return `PKR ${PKR.format(amount)}`;
}

/** Reads a whole-rupee amount typed by a person ("3,000" or "3000"). Empty gives null. */
export function parseRupees(value: unknown): number | null | "invalid" {
  const text = String(value ?? "").replace(/[,\s]/g, "");
  if (text === "") return null;
  if (!/^\d+$/.test(text)) return "invalid";
  return Number(text);
}
