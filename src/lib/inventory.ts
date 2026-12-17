import { useMemo } from "react";
import { createPersistedStore, usePersisted } from "./persisted-store";
import { PRODUCTS } from "./products";
import type { InventoryRecord, InventoryState, InventoryStatus, Product } from "./types";

const EMPTY: InventoryState = { records: {}, custom: [] };

export const inventoryStore = createPersistedStore<InventoryState>({
  key: "kj.inventory",
  version: 1,
  empty: EMPTY,
  seed: () => ({ records: {}, custom: [] }),
});

/* ---------- Specifications ----------
   Gold weight and diamond carat come from the official product pages (Product.specs) whenever
   the site publishes them. Certificate numbers and statuses are deterministic SAMPLE values so
   the portal demonstrates well. They are not facts about the real pieces and are never shown on
   the storefront. Weights are also the fallback sample for any piece the site gives none for. */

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

export function resolveRecord(p: Product, state: InventoryState): InventoryRecord {
  return { ...sampleDefaults(p), ...state.records[p.sku] };
}

export function effectivePrice(p: Pick<Product, "sku" | "price">, state: InventoryState): number {
  return state.records[p.sku]?.priceOverride ?? p.price;
}

/* ---------- Hooks ---------- */

export function useInventory(): InventoryState {
  return usePersisted(inventoryStore);
}

/** Scraped catalogue plus any SKUs added in the admin, in this browser. */
export function useAllProducts(): Product[] {
  const inv = useInventory();
  return useMemo(() => [...PRODUCTS, ...inv.custom], [inv.custom]);
}

/** Apply owner price edits to a static product list. Identity-preserving when nothing changed. */
export function useEffectiveProducts(base: Product[]): Product[] {
  const inv = useInventory();
  return useMemo(() => {
    let changed = false;
    const next = base.map((p) => {
      const price = inv.records[p.sku]?.priceOverride;
      if (price !== undefined && price !== p.price) {
        changed = true;
        return { ...p, price };
      }
      return p;
    });
    return changed ? next : base;
  }, [base, inv.records]);
}

/**
 * Availability the public storefront may show. Only statuses a person set in this browser
 * count; the sample defaults used by the admin never leak onto the public pages.
 */
export function useStorefrontStatuses(): Record<string, InventoryStatus> {
  const inv = useInventory();
  return useMemo(() => {
    const out: Record<string, InventoryStatus> = {};
    for (const [sku, rec] of Object.entries(inv.records)) {
      if (rec.touched && rec.status && (rec.status === "Reserved for Viewing" || rec.status === "Sold")) {
        out[sku] = rec.status;
      }
    }
    return out;
  }, [inv.records]);
}

/* ---------- Mutations ---------- */

const now = () => new Date().toISOString();

export function patchRecord(sku: string, patch: Partial<InventoryRecord>) {
  inventoryStore.set((s) => ({
    ...s,
    records: { ...s.records, [sku]: { ...s.records[sku], ...patch, touched: true, updatedAt: now() } },
  }));
}

/** Change a piece's status by hand. Moving it out of Reserved for Viewing drops the link to the booking that held it. */
export function setStatus(sku: string, status: InventoryStatus) {
  inventoryStore.set((s) => {
    const next: Partial<InventoryRecord> = { ...s.records[sku], status, touched: true, updatedAt: now() };
    if (status !== "Reserved for Viewing") {
      delete next.reservedBy;
      delete next.prevStatus;
    }
    return { ...s, records: { ...s.records, [sku]: next } };
  });
}

export function clearPriceOverride(sku: string) {
  inventoryStore.set((s) => {
    const existing = { ...s.records[sku] };
    delete existing.priceOverride;
    return { ...s, records: { ...s.records, [sku]: existing } };
  });
}

export function addCustomProduct(p: Product, record?: Partial<InventoryRecord>) {
  inventoryStore.set((s) => ({
    custom: [p, ...s.custom.filter((c) => c.sku !== p.sku)],
    records: { ...s.records, [p.sku]: { ...record, touched: true, updatedAt: now() } },
  }));
}

export function updateCustomProduct(sku: string, patch: Partial<Product>) {
  inventoryStore.set((s) => ({ ...s, custom: s.custom.map((c) => (c.sku === sku ? { ...c, ...patch } : c)) }));
}

export function removeCustomProduct(sku: string) {
  inventoryStore.set((s) => {
    const records = { ...s.records };
    delete records[sku];
    return { custom: s.custom.filter((c) => c.sku !== sku), records };
  });
}

/** Hold pieces for a confirmed viewing. Only pieces currently In Vault or On Display are held. */
export function reserveForBooking(skus: string[], bookingId: string) {
  inventoryStore.set((s) => {
    const all = [...PRODUCTS, ...s.custom];
    const records = { ...s.records };
    for (const sku of skus) {
      const product = all.find((p) => p.sku === sku);
      if (!product) continue;
      const current = resolveRecord(product, s);
      if (current.status === "In Vault" || current.status === "On Display") {
        records[sku] = {
          ...records[sku],
          status: "Reserved for Viewing",
          prevStatus: current.status,
          reservedBy: bookingId,
          touched: true,
          updatedAt: now(),
        };
      }
    }
    return { ...s, records };
  });
}

export function releaseForBooking(bookingId: string) {
  inventoryStore.set((s) => {
    const records = { ...s.records };
    for (const [sku, rec] of Object.entries(records)) {
      if (rec.reservedBy === bookingId && rec.status === "Reserved for Viewing") {
        records[sku] = {
          ...rec,
          status: rec.prevStatus ?? "On Display",
          reservedBy: undefined,
          prevStatus: undefined,
          touched: true,
          updatedAt: now(),
        };
      }
    }
    return { ...s, records };
  });
}

export function resetInventory() {
  inventoryStore.reset();
}
