import Link from "next/link";
import { ArchFrame } from "@/components/arch";
import { ProductImage } from "@/components/product-image";
import { Reveal, RevealGroup } from "@/components/motion/reveal";
import { cn, pluralise } from "@/lib/format";
import { collectionsWithCounts } from "@/lib/products";
import type { Product, ProductImage as Img } from "@/lib/types";

/** Vertical offsets so the five arches read as a skyline rather than a grid of cards. */
const OFFSETS = ["lg:mt-0", "lg:mt-16", "lg:mt-6", "lg:mt-24", "lg:mt-10"];

const ARCH_SIZES = "(min-width: 1024px) 18vw, (min-width: 640px) 42vw, 68vw";

/**
 * Every arch shows jewellery photography inside a fine champagne hairline. A cover the Director uploads in the vault
 * replaces the default; otherwise the arch uses the best piece of that collection. A collection with no piece
 * of its own yet borrows a photograph from the house and says so: "By appointment".
 */
export function CollectionsRow({ products, covers }: { products: Product[]; covers: Record<string, { cover?: Img; banner?: Img }> }) {
  const items = collectionsWithCounts(products);

  return (
    <section id="collections" className="cv-auto bg-bone py-28 sm:py-36">
      <div className="wrap">
        <div className="max-w-2xl">
          <Reveal as="h2" className="display text-[clamp(2.6rem,5.6vw,4.8rem)] text-obsidian">
            Choose by craft
          </Reveal>
          <Reveal as="p" delay={0.1} className="mt-6 max-w-lg text-[1.0625rem] leading-relaxed text-stone">
            Diamond, gold, polki and kundan each have their own character. Start with the one you are drawn to.
          </Reveal>
        </div>

        <RevealGroup as="ul" className="no-scrollbar -mx-[var(--gutter)] mt-16 flex snap-x gap-5 overflow-x-auto px-[var(--gutter)] pb-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-28">
          {items.map((c, i) => {
            const cover = covers[c.slug]?.cover;
            const photo = cover ? { images: [cover], name: c.name, sku: c.slug } : c.lead;
            const byAppointment = !cover && (c.borrowed || c.count === 0);
            return (
              <Reveal as="li" key={c.slug} className={cn("w-[68%] shrink-0 snap-start sm:w-[42%] lg:w-auto", OFFSETS[i])}>
                <Link href={`/collections/${c.slug}`} className="group block">
                  <ArchFrame className="aspect-[3/4.3]" tone="gold">
                    {photo ? (
                      <div className="absolute inset-0 transition-transform duration-[800ms] ease-silk group-hover:scale-[1.06]">
                        <ProductImage product={photo} sizes={ARCH_SIZES} quality={75} fit="cover" />
                      </div>
                    ) : null}
                    {byAppointment ? (
                      <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-obsidian/80 to-transparent pb-[14%] pt-16">
                        <span className="label !text-[0.625rem] text-ivory">By appointment</span>
                      </div>
                    ) : null}
                  </ArchFrame>
                  <h3 className="mt-7 font-serif text-[1.85rem] font-light leading-tight tracking-[-0.01em] text-obsidian">{c.short}</h3>
                  <p className="mt-2 max-w-[22ch] text-[0.9375rem] leading-snug text-stone">{c.craft}</p>
                  <span className="label link-edit mt-4 !text-[0.625rem] text-obsidian">
                    {c.count > 0 ? `${pluralise(c.count, "piece")}` : "Shown in private"}
                    <span className="arrow" aria-hidden="true">
                      →
                    </span>
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </RevealGroup>
      </div>
    </section>
  );
}
