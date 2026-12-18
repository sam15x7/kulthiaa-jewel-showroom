import raw from "@/data/products.json";
import { COLLECTIONS } from "./collections";
import type { CollectionSlug, Product } from "./types";

/** The scraped catalogue, most valuable first. Static: safe to import from server and client code. */
export const PRODUCTS: Product[] = [...(raw as unknown as Product[])].sort(
  (a, b) => b.price - a.price || a.sku.localeCompare(b.sku),
);

export const PRODUCT_BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));
export const PRODUCT_BY_SKU = new Map(PRODUCTS.map((p) => [p.sku.toUpperCase(), p]));

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCT_BY_SLUG.get(slug);
}

export function getProductBySku(sku: string): Product | undefined {
  return PRODUCT_BY_SKU.get(sku.toUpperCase());
}

/** True when the piece is listed under the collection. Most pieces sit in more than one, for example Diamond and Signature. */
export function inCollection(p: Pick<Product, "collection" | "collections">, slug: CollectionSlug): boolean {
  return p.collections ? p.collections.includes(slug) : p.collection === slug;
}

export function productsInCollection(slug: CollectionSlug, products: Product[] = PRODUCTS): Product[] {
  return products.filter((p) => inCollection(p, slug));
}

/**
 * Art direction for the collection arches: the piece that best stands for each collection, picked by
 * eye from the photographs (white diamonds for Diamond, ruby and gold for Signature Bridal). If a
 * preferred SKU is ever missing or already used, the arch falls back to the best unused piece.
 */
const ARCH_PREFERENCE: Partial<Record<CollectionSlug, string>> = {
  diamond: "N-2654",
  "signature-bridal": "N-2389",
};

/**
 * Which pieces the home page shows where, chosen so that no photograph appears twice on the page:
 * the five most valuable pieces are the "selected" spread, the next four bridal sets fill the
 * bridal band, and each collection arch takes one piece that is still unused. A collection with no
 * piece of its own (Ishwaraa Gold, Taraash Polki and Kundan until pieces are added) borrows a spare photograph
 * from the house and is flagged `borrowed`, so the arch can say "By appointment".
 */
export function homePicks(products: Product[] = PRODUCTS) {
  const photographed = products.filter((p) => p.images.length > 0);
  const featured = photographed.slice(0, 5);
  const used = new Set(featured.map((p) => p.sku));
  const bridal = photographed
    .filter((p) => inCollection(p, "signature-bridal") && !used.has(p.sku))
    .slice(0, 4);
  for (const p of bridal) used.add(p.sku);

  const arches = new Map<CollectionSlug, { piece?: Product; borrowed: boolean }>();
  for (const c of COLLECTIONS) {
    const pool = photographed.filter((p) => inCollection(p, c.slug) && !used.has(p.sku));
    const pick = pool.find((p) => p.sku === ARCH_PREFERENCE[c.slug]) ?? pool[0];
    if (pick) used.add(pick.sku);
    arches.set(c.slug, { piece: pick, borrowed: false });
  }
  for (const c of COLLECTIONS) {
    const cur = arches.get(c.slug);
    if (cur?.piece) continue;
    const spare = photographed.find((p) => !used.has(p.sku));
    if (spare) used.add(spare.sku);
    arches.set(c.slug, { piece: spare, borrowed: true });
  }
  return { featured, bridal, archLead: (slug: CollectionSlug) => arches.get(slug) };
}

export function collectionsWithCounts(products: Product[] = PRODUCTS) {
  const { archLead } = homePicks(products);
  return COLLECTIONS.map((c) => ({
    ...c,
    count: products.filter((p) => inCollection(p, c.slug)).length,
    lead: archLead(c.slug)?.piece,
    borrowed: archLead(c.slug)?.borrowed ?? false,
  }));
}

/** Preferred order for the category filter. Any extra category found on the source site follows alphabetically. */
export const CATEGORY_ORDER = ["Necklace", "Bracelet", "Earrings", "Rings", "Bridal"];

export function orderCategories(categories: Iterable<string>): string[] {
  const set = new Set(categories);
  const known = CATEGORY_ORDER.filter((c) => set.has(c));
  const extra = [...set].filter((c) => !CATEGORY_ORDER.includes(c)).sort();
  return [...known, ...extra];
}

export interface PriceBand {
  id: string;
  label: string;
  min: number;
  max: number;
}

const LAKH = 100_000;

export const PRICE_BANDS: PriceBand[] = [
  { id: "any", label: "Any price", min: 0, max: Number.POSITIVE_INFINITY },
  { id: "under-5", label: "Under ₹5 lakh", min: 0, max: 5 * LAKH },
  { id: "5-8", label: "₹5 to ₹8 lakh", min: 5 * LAKH, max: 8 * LAKH },
  { id: "8-10", label: "₹8 to ₹10 lakh", min: 8 * LAKH, max: 10 * LAKH },
  { id: "10-plus", label: "₹10 lakh and above", min: 10 * LAKH, max: Number.POSITIVE_INFINITY },
];

export function inBand(price: number, band: PriceBand): boolean {
  return price >= band.min && price < band.max;
}

export function primaryImage(p: Pick<Product, "images">) {
  return p.images[0];
}
