const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** 1259440 -> "₹12,59,440" (Indian digit grouping). */
export function formatINR(value: number): string {
  return `₹${inr.format(Math.round(value))}`;
}

/** 1259440 -> "₹12.6 lakh", 25000000 -> "₹2.5 crore". For dashboards only; prices elsewhere use formatINR. */
export function formatCompactINR(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${trim(value / 1e7)} crore`;
  if (abs >= 1e5) return `₹${trim(value / 1e5)} lakh`;
  return formatINR(value);
}

function trim(n: number): string {
  return n.toFixed(2).replace(/\.?0+$/, "");
}

/** Parse "₹12,59,440", "Rs. 1,259,440.00" or "1259440" into a number. Returns NaN when no digits. */
export function parseINR(input: string): number {
  const cleaned = input.replace(/[^\d.]/g, "");
  if (!cleaned) return Number.NaN;
  return Number.parseFloat(cleaned);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function pluralise(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
