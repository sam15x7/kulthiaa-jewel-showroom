import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BookButton } from "@/components/booking/book-button";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import { COLLECTIONS, COLLECTION_BY_SLUG } from "@/lib/collections";
import { productsInCollection } from "@/lib/products";
import { getCatalog, getCovers } from "@/server/catalog";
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

export default async function CollectionPage({ params }: RouteParams) {
  const { slug } = await params;
  const meta = COLLECTION_BY_SLUG.get(slug as CollectionSlug);
  if (!meta) notFound();
  const [all, covers] = await Promise.all([getCatalog(), getCovers()]);
  const products = productsInCollection(meta.slug, all);
  const banner = covers[meta.slug]?.banner;

  return (
    <>
      <header className="relative isolate overflow-hidden bg-obsidian">
        {banner ? (
          <>
            <Image src={banner.src} alt={banner.alt ?? `${meta.name} collection`} fill priority sizes="100vw" quality={75} className="-z-10 object-cover opacity-70" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-obsidian via-obsidian/50 to-obsidian/20" aria-hidden="true" />
          </>
        ) : null}
        <div className={`wrap on-dark ${banner ? "pb-16 pt-32 sm:pb-20 sm:pt-44" : "pb-14 pt-20 sm:pb-20 sm:pt-28"}`}>
          <Reveal as="h1" className="display text-[clamp(2.8rem,6.4vw,5.6rem)] text-ivory">{meta.name}</Reveal>
          <Reveal as="p" delay={0.08} className="lede mt-5 max-w-2xl text-[1.45rem] text-ivory/85">{meta.craft}</Reveal>
          <Reveal as="p" delay={0.16} className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-ivory/65">{meta.blurb}</Reveal>
        </div>
      </header>
      <div className="pt-14">
        {products.length > 0 ? (
          <CatalogExplorer products={products} initialCollection={meta.slug} lockCollection />
        ) : (
          <ShownInPrivate name={meta.name} />
        )}
      </div>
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
      <div className="on-dark relative overflow-hidden border border-champagne/40 bg-obsidian px-7 py-16 text-ivory sm:px-14 sm:py-24">
        <div className="relative max-w-xl">
          <span className="mb-8 block h-px w-12 bg-champagne" aria-hidden="true" />
          <h2 id="private-heading" className="display text-[clamp(2.2rem,4.4vw,3.6rem)] text-ivory">
            Shown in private
          </h2>
          <p className="mt-6 text-[1.0625rem] leading-relaxed text-ivory/85">
            No pieces from the {name} collection are listed online yet. They are brought out for you at the Pretoria
            Street showroom, or shown live on a WhatsApp video call. Tell us what you are looking for and we will
            prepare a selection.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <BookButton className="btn btn-ivory">Request a private viewing</BookButton>
            <a href={ask} target="_blank" rel="noopener noreferrer" className="btn btn-line-light">
              WhatsApp concierge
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
