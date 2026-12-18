import type { InventoryRecord, InventoryStatus, Product } from "./types";

/* Deterministic SAMPLE values for pieces the official site gives no figures for. Pure: safe on server and client. */

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function unit(sku: string, salt: string): number {
  return (hash(`${sku}:${salt}`) % 10000) / 10000;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const GOLD_RANGE_G: Record<string, [number, number]> = {
  Necklace: [28, 96],
  Bridal: [70, 180],
  Bracelet: [14, 46],
  Earrings: [6, 26],
  Rings: [3, 14],
};

const STONE_COLLECTIONS = new Set(["diamond", "taraash-polki", "signature-bridal"]);

export function sampleDefaults(p: Product): InventoryRecord {
  const [lo, hi] = GOLD_RANGE_G[p.category] ?? [10, 60];
  const bearsStones = (p.specs?.diamondCt ?? 0) > 0 || STONE_COLLECTIONS.has(p.collection);
  const r = unit(p.sku, "status");
  const status: InventoryStatus =
    r < 0.48 ? "On Display" : r < 0.86 ? "In Vault" : r < 0.95 ? "Reserved for Viewing" : "Sold";
  return {
    status,
    goldWeightG: p.specs?.goldWeightG ?? round2(lo + (hi - lo) * unit(p.sku, "gold")),
    diamondCt:
      p.specs?.diamondCt ??
      (bearsStones ? round2(Math.min(18, Math.max(0.4, (p.price / 140_000) * (0.7 + unit(p.sku, "ct") * 0.6)))) : null),
    igiCertNo: bearsStones ? `IGI-SAMPLE-${100000 + Math.floor(unit(p.sku, "igi") * 899999)}` : "",
    notes: "",
    touched: false,
  };
}

