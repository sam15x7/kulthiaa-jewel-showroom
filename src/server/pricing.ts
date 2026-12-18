import type { Purity, StoredProduct, GoldRate, Breakup } from "./types";

export const GST_RATE = 3;
export const HSN = "7113";

export function latestRates(rates: GoldRate[]): Partial<Record<Purity, GoldRate>> {
  const out: Partial<Record<Purity, GoldRate>> = {};
  for (const r of [...rates].sort((a, b) => a.effectiveAt.localeCompare(b.effectiveAt))) out[r.purity] = r;
  return out;
}

export interface RepriceRow {
  id: string;
  sku: string;
  name: string;
  purity: Purity;
  goldWeightG: number;
  oldPrice: number;
  newPrice: number;
  delta: number;
  breakup?: Breakup;
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/**
 * Gold-linked indicative repricing. The metal component moves by (new rate - old rate) x gold weight, GST at 3% on
 * top, and the result rounds to the nearest rupee 10. Pieces with no gold weight or no purity in the table are left alone.
 * If the published breakup is complete it is restated so it still adds up to the new price.
 */
export function previewRepricing(products: StoredProduct[], previous: Partial<Record<Purity, GoldRate>>, next: Partial<Record<Purity, number>>): { rows: RepriceRow[]; skipped: { baseline: Purity[]; unlinked: number } } {
  const rows: RepriceRow[] = [];
  const baseline: Purity[] = [];
  let unlinked = 0;
  for (const p of products) {
    const purity = p.specs?.goldPurity as Purity | undefined;
    const w = p.specs?.goldWeightG;
    if (!purity || !w || !next[purity]) {
      if (p.published && !p.archived) unlinked++;
      continue;
    }
    const was = previous[purity]?.ratePerG;
    if (was == null) {
      if (!baseline.includes(purity)) baseline.push(purity);
      continue;
    }
    const metalDelta = (next[purity]! - was) * w;
    if (metalDelta === 0) continue;
    const gstRate = p.specs?.breakup?.gstRate ?? GST_RATE;
    const delta = roundTo(metalDelta * (1 + gstRate / 100), 10);
    const b = p.specs?.breakup;
    let breakup: Breakup | undefined;
    if (b?.gold != null && b.subtotal != null && b.gst != null) {
      const gold = Math.round(b.gold + metalDelta);
      const subtotal = Math.round(b.subtotal + metalDelta);
      breakup = { ...b, gold, subtotal, gst: Math.round((subtotal * gstRate) / 100) };
    }
    rows.push({ id: p.id, sku: p.sku, name: p.name, purity, goldWeightG: w, oldPrice: p.price, newPrice: Math.max(1, p.price + delta), delta, breakup });
  }
  return { rows, skipped: { baseline, unlinked } };
}

export function gstSplit(price: number, rate = GST_RATE) {
  const subtotal = Math.round(price / (1 + rate / 100));
  return { subtotal, gst: price - subtotal, rate };
}
