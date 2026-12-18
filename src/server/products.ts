import "server-only";
import type { InventoryStatus, Product } from "@/lib/types";
import { uuid } from "./crypto";
import { ApiError } from "./auth";
import type { ProductInput } from "./schemas";
import type { Store, StoredProduct } from "./types";

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export async function uniqueSlug(store: Store, base: string, selfId?: string): Promise<string> {
  let slug = slugify(base) || "piece";
  for (let i = 2; ; i++) {
    const hit = await store.getProductBySlug(slug);
    if (!hit || hit.id === selfId) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

/** Reject a breakup that does not add up to the price: the storefront only ever shows a breakup that does. */
export function checkBreakup(price: number, b: ProductInput["breakup"]) {
  if (b?.subtotal != null && b.gst != null && Math.abs(b.subtotal + b.gst - price) > 2) {
    throw new ApiError(400, "The price breakup does not add up to the price.", "invalid", { issues: [{ path: "breakup", message: "Subtotal plus GST must equal the price." }] });
  }
}

function specsFrom(i: Partial<ProductInput>, prev: Product["specs"] = {}): NonNullable<Product["specs"]> {
  const s = { ...prev };
  if (i.goldPurity !== undefined) s.goldPurity = i.goldPurity;
  if (i.goldWeightG !== undefined) s.goldWeightG = i.goldWeightG ?? undefined;
  if (i.grossWeightG !== undefined) s.grossWeightG = i.grossWeightG ?? undefined;
  if (i.diamondCt !== undefined) s.diamondCt = i.diamondCt ?? undefined;
  if (i.breakup !== undefined) s.breakup = i.breakup;
  return s;
}

export async function buildNewProduct(store: Store, i: ProductInput): Promise<StoredProduct> {
  const sku = i.sku.toUpperCase();
  const all = await store.listProducts();
  if (all.some((p) => p.sku.toUpperCase() === sku)) throw new ApiError(409, `SKU ${sku} already exists.`, "duplicate_sku");
  checkBreakup(i.price, i.breakup);
  const now = new Date().toISOString();
  return {
    id: uuid(),
    sku,
    slug: await uniqueSlug(store, `${i.name} ${sku}`),
    name: i.name,
    category: i.category,
    collection: i.collection,
    collections: Array.from(new Set([i.collection, ...(i.collections ?? [])])),
    price: i.price,
    description: i.description || undefined,
    specs: specsFrom(i),
    images: [],
    igiCertNo: i.igiCertNo ?? "",
    huid: i.huid ?? "",
    notes: i.notes ?? "",
    status: (i.status as InventoryStatus) ?? "In Vault",
    statusTouched: true,
    published: i.published ?? true,
    archived: false,
    custom: true,
    createdAt: now,
    updatedAt: now,
  };
}

export async function applyProductPatch(store: Store, cur: StoredProduct, i: Partial<ProductInput> & { archived?: boolean }): Promise<StoredProduct> {
  const next: StoredProduct = { ...cur };
  if (i.sku && i.sku.toUpperCase() !== cur.sku.toUpperCase()) {
    const sku = i.sku.toUpperCase();
    if ((await store.listProducts()).some((p) => p.id !== cur.id && p.sku.toUpperCase() === sku)) throw new ApiError(409, `SKU ${sku} already exists.`, "duplicate_sku");
    next.sku = sku;
  }
  if (i.name !== undefined) next.name = i.name;
  if (i.category !== undefined) next.category = i.category;
  if (i.collection !== undefined) {
    next.collection = i.collection;
    next.collections = Array.from(new Set([i.collection, ...(i.collections ?? cur.collections ?? [])]));
  } else if (i.collections !== undefined) next.collections = Array.from(new Set([cur.collection, ...i.collections]));
  if (i.price !== undefined) next.price = i.price;
  if (i.description !== undefined) next.description = i.description || undefined;
  if (i.igiCertNo !== undefined) next.igiCertNo = i.igiCertNo;
  if (i.huid !== undefined) next.huid = i.huid;
  if (i.notes !== undefined) next.notes = i.notes;
  if (i.status !== undefined) {
    next.status = i.status as InventoryStatus;
    next.statusTouched = true;
    if (i.status !== "Reserved for Viewing") next.hold = undefined;
  }
  if (i.published !== undefined) next.published = i.published;
  if (i.archived !== undefined) {
    next.archived = i.archived;
    if (i.archived) next.published = false;
  }
  next.specs = specsFrom(i, cur.specs);
  checkBreakup(next.price, next.specs?.breakup);
  next.updatedAt = new Date().toISOString();
  return next;
}

/** The fields a change touched, before and after, for the audit log. */
export function diffRecords(before: Record<string, unknown>, after: Record<string, unknown>) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (k === "updatedAt" || k === "images") continue;
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
      b[k] = before[k] ?? null;
      a[k] = after[k] ?? null;
    }
  }
  return { before: b, after: a };
}

export async function reserveForBooking(store: Store, skus: string[], bookingId: string) {
  const all = await store.listProducts();
  for (const sku of skus) {
    const p = all.find((x) => x.sku === sku);
    if (p && (p.status === "In Vault" || p.status === "On Display")) {
      await store.saveProduct({ ...p, hold: { bookingId, prevStatus: p.status }, status: "Reserved for Viewing", statusTouched: true, updatedAt: new Date().toISOString() });
    }
  }
}

export async function releaseForBooking(store: Store, bookingId: string) {
  for (const p of await store.listProducts()) {
    if (p.hold?.bookingId === bookingId && p.status === "Reserved for Viewing") {
      await store.saveProduct({ ...p, status: p.hold.prevStatus, hold: undefined, updatedAt: new Date().toISOString() });
    }
  }
}
