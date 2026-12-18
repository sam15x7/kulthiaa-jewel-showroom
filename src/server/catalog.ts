import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { CollectionCover, StoredProduct } from "./types";
import { getStore } from "./store";
import type { Product, ProductImage } from "@/lib/types";

/**
 * Public catalogue readers. They are cached under the "catalog" tag, and every admin write calls
 * revalidateTag("catalog") plus revalidatePath for the pages it touched, so a new piece is live straight away.
 * Anything private (notes, the certificate scan, unpublished or archived pieces) is removed here, once, for every caller.
 */

export function toPublic(p: StoredProduct): Product {
  const { notes, certificate, statusTouched, published, archived, createdAt, updatedAt, status, igiCertNo, ...rest } = p;
  void notes; void published; void archived; void createdAt;
  const publicStatus = statusTouched && (status === "Reserved for Viewing" || status === "Sold") ? status : undefined;
  return {
    ...rest,
    status: publicStatus,
    igiCertNo: igiCertNo && !/^IGI-SAMPLE/i.test(igiCertNo) ? igiCertNo : undefined,
    hasCertificate: Boolean(certificate),
    updatedAt,
  };
}

const visible = (p: StoredProduct) => p.published && !p.archived;
const byValue = (a: Product, b: Product) => b.price - a.price || a.sku.localeCompare(b.sku);

export async function getCatalog(): Promise<Product[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");
  const all = await (await getStore()).listProducts();
  return all.filter(visible).map(toPublic).sort(byValue);
}

export async function getPieceBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheTag("catalog", `piece:${slug}`);
  cacheLife("hours");
  const p = await (await getStore()).getProductBySlug(slug);
  return p && visible(p) ? toPublic(p) : null;
}

export async function getCovers(): Promise<Record<string, { cover?: ProductImage; banner?: ProductImage }>> {
  "use cache";
  cacheTag("catalog", "covers");
  cacheLife("hours");
  const rows: CollectionCover[] = await (await getStore()).listCovers();
  return Object.fromEntries(rows.map((c) => [c.slug, { cover: c.cover, banner: c.banner }]));
}

export async function getSlugs(): Promise<string[]> {
  return (await getCatalog()).map((p) => p.slug);
}
