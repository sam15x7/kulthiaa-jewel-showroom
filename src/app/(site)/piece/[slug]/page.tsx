import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/product/product-detail";
import { formatINR } from "@/lib/format";
import { PRODUCTS, productsInCollection } from "@/lib/products";
import { getCatalog, getPieceBySlug } from "@/server/catalog";

type RouteParams = { params: Promise<{ slug: string }> };

/**
 * Pieces that exist at build time are prerendered. Pieces added later in the vault are rendered on first
 * request and cached under the catalogue tag, so a new SKU has a live page the moment it is published.
 */
export async function generateStaticParams() {
  try {
    const live = await getCatalog();
    if (live.length) return live.map((p) => ({ slug: p.slug }));
  } catch {
    /* the database may be unreachable during a build: fall back to the seed catalogue */
  }
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPieceBySlug(slug);
  if (!product) return { title: "Piece not found" };
  return {
    title: `${product.name} ${product.sku}`,
    description: `${product.name}, SKU ${product.sku}, listed at ${formatINR(product.price)}. Request a private viewing or write to the concierge on WhatsApp.`,
    alternates: { canonical: `/piece/${product.slug}` },
  };
}

export default async function PiecePage({ params }: RouteParams) {
  const { slug } = await params;
  const product = await getPieceBySlug(slug);
  if (!product) notFound();

  const all = await getCatalog();
  const related = productsInCollection(product.collection, all)
    .filter((p) => p.sku !== product.sku)
    .sort((a, b) => Number(b.images.length > 0) - Number(a.images.length > 0))
    .slice(0, 4);

  return <ProductDetail product={product} related={related} />;
}
