import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { BookButton } from "@/components/booking/book-button";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import { Lattice } from "@/components/lattice";
import { COLLECTIONS, COLLECTION_BY_SLUG } from "@/lib/collections";
import { productsInCollection } from "@/lib/products";
import type { CollectionSlug } from "@/lib/types";
import { waLink } from "@/lib/whatsapp";

export function generateStaticParams() {
  return COLLECTIONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const meta = COLLECTION_BY_SLUG.get(slug as CollectionSlug);
  return meta ? { title: meta.name, description: meta.craft } : {};
}

type RouteParams = { params: Promise<{ slug: string }> };

/** `params` is URL data: read it inside Suspense so the shell stays prerenderable. */
export default function CollectionPage({ params }: RouteParams) {
  return (
    <Suspense fallback={<CollectionFallback />}>
      <CollectionContent params={params} />
    </Suspense>
  );
}

async function CollectionContent({ params }: RouteParams) {
  const { slug } = await params;
  const meta = COLLECTION_BY_SLUG.get(slug as CollectionSlug);
  if (!meta) notFound();
  const products = productsInCollection(meta.slug);

  return (
    <>
      <header className="wrap pb-12 pt-14 sm:pb-16 sm:pt-20">
        <h1 className="display text-[clamp(2.8rem,6.4vw,5.6rem)] text-obsidian">{meta.name}</h1>
        <p className="lede mt-5 max-w-2xl text-[1.45rem] text-obsidian/80">{meta.craft}</p>
        <p className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-stone">{meta.blurb}</p>
      </header>
      {products.length > 0 ? (
        <CatalogExplorer products={products} initialCollection={meta.slug} lockCollection />
      ) : (
        <ShownInPrivate name={meta.name} />
      )}
    </>
  );
}

/**
 * The official site lists no pieces for some collections yet. Say so plainly and offer the two ways
 * to see them, instead of an empty grid with filters that can only return nothing.
 */
function ShownInPrivate({ name }: { name: string }) {
  const ask = waLink(`Namaste Kulthiaa Jewel, I would like to see pieces from the ${name} collection.`);
  return (
    <section className="wrap pb-24 sm:pb-32" aria-labelledby="private-heading">
      <div className="relative overflow-hidden bg-velvet px-7 py-16 text-ivory sm:px-14 sm:py-24">
        <Lattice />
        <div
          className="absolute inset-0 bg-gradient-to-b from-velvet/95 via-velvet/90 to-velvet/80 sm:bg-gradient-to-r sm:from-velvet sm:from-35% sm:via-velvet/80 sm:via-60% sm:to-velvet/20"
          aria-hidden="true"
        />
        <div className="relative max-w-xl">
          <h2 id="private-heading" className="display text-[clamp(2.2rem,4.4vw,3.6rem)] text-ivory">
            Shown in private
          </h2>
          <p className="mt-6 text-[1.0625rem] leading-relaxed text-ivory/85">
            No pieces from the {name} collection are listed online yet. They are brought out for you at the Pretoria
            Street showroom, or shown live on a WhatsApp video call. Tell us what you are looking for and we will
            prepare a selection.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <BookButton className="btn btn-gold">Book a private viewing</BookButton>
            <a href={ask} target="_blank" rel="noopener noreferrer" className="btn btn-line-light">
              Ask on WhatsApp
            </a>
          </div>
          <p className="mt-9 text-[0.9375rem] text-ivory/75">
            In the meantime, <Link href="/catalog" className="link-quiet text-ivory">browse the catalogue</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}

function CollectionFallback() {
  return (
    <div className="wrap pb-24 pt-14 sm:pt-20" aria-busy="true" aria-label="Loading collection">
      <div className="h-16 w-2/3 max-w-xl bg-bone" />
      <div className="mt-6 h-6 w-1/2 max-w-md bg-bone" />
    </div>
  );
}
