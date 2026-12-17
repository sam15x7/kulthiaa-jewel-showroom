import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductDetail } from "@/components/product/product-detail";
import { formatINR } from "@/lib/format";
import { PRODUCTS, getProductBySlug, productsInCollection } from "@/lib/products";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return {};
  return {
    title: `${product.name} ${product.sku}`,
    description: `${product.name}, SKU ${product.sku}, listed at ${formatINR(product.price)}. Book a private viewing or enquire on WhatsApp.`,
  };
}

type RouteParams = { params: Promise<{ slug: string }> };

/**
 * `params` is URL data. It is read inside a Suspense boundary (not at the top of the page)
 * so the surrounding shell can be prerendered and shared between every piece.
 */
export default function PiecePage({ params }: RouteParams) {
  return (
    <Suspense fallback={<PieceFallback />}>
      <PieceContent params={params} />
    </Suspense>
  );
}

async function PieceContent({ params }: RouteParams) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = productsInCollection(product.collection)
    .filter((p) => p.sku !== product.sku)
    .sort((a, b) => Number(b.images.length > 0) - Number(a.images.length > 0))
    .slice(0, 4);

  return <ProductDetail product={product} related={related} />;
}

function PieceFallback() {
  return (
    <div className="wrap pb-24 pt-10" aria-busy="true" aria-label="Loading piece">
      <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div className="aspect-[4/5] bg-bone" />
        <div className="space-y-5 pt-4">
          <div className="h-3 w-24 bg-bone" />
          <div className="h-14 w-4/5 bg-bone" />
          <div className="h-8 w-40 bg-bone" />
        </div>
      </div>
    </div>
  );
}
