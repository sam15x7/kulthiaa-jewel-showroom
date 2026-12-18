import "server-only";
import { seedBookings } from "@/lib/booking-rules";
import { sampleDefaults } from "@/lib/inventory-sample";
import { seedOrders } from "@/lib/order-seeds";
import { PRODUCTS } from "@/lib/products";
import type { GoldRate, StoredProduct } from "./types";
import { uuid } from "./crypto";

/** The scraped catalogue as stored records. Status, weights and certificate numbers that the official site does not publish are SAMPLE values. */
export function seedProducts(opts: { realOnly?: boolean } = {}): StoredProduct[] {
  const at = new Date().toISOString();
  return PRODUCTS.map((p) => {
    // Production starts from what the official site really publishes. Invented weights and certificate numbers stay in demo mode.
    const d = opts.realOnly ? { status: "In Vault" as const, goldWeightG: null, diamondCt: null, igiCertNo: "" } : sampleDefaults(p);
    const specs = { ...p.specs };
    if (specs.goldWeightG == null && d.goldWeightG != null) specs.goldWeightG = d.goldWeightG;
    if (specs.diamondCt == null && d.diamondCt != null) specs.diamondCt = d.diamondCt;
    return {
      ...p,
      id: uuid(),
      specs,
      status: d.status,
      statusTouched: false,
      igiCertNo: d.igiCertNo,
      notes: "",
      published: true,
      archived: false,
      createdAt: at,
      updatedAt: at,
    };
  });
}

export function seedGoldRates(): GoldRate[] {
  const at = new Date().toISOString();
  return (
    [
      ["22K", 7250],
      ["18K", 5930],
      ["14K", 4620],
    ] as const
  ).map(([purity, ratePerG]) => ({ id: uuid(), purity, ratePerG, effectiveAt: at, createdBy: "Demonstration rate", sample: true }));
}

export { seedBookings, seedOrders };
