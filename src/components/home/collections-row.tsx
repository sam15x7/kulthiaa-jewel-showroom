import Link from "next/link";
import { ArchFrame } from "@/components/arch";
import { IconGem } from "@/components/icons";
import { Lattice } from "@/components/lattice";
import { ProductImage } from "@/components/product-image";
import { cn, pluralise } from "@/lib/format";
import { collectionsWithCounts } from "@/lib/products";

/** Vertical offsets so the five arches read as a skyline rather than a grid of cards. */
const OFFSETS = ["lg:mt-0", "lg:mt-14", "lg:mt-5", "lg:mt-20", "lg:mt-9"];

const ARCH_SIZES = "(min-width: 1024px) 18vw, (min-width: 640px) 42vw, 68vw";

/**
 * Each arch shows a real photograph of a piece from that collection. Collections the official site
 * lists no pieces for yet (Ishwaraa Gold, Taraash Polki, Kundan) get the showroom's lattice and say
 * "By appointment" rather than a borrowed picture. (The house's wide couture banner stays in the
 * hero: cropped to an arch it cuts the necklace in half.)
 */
export function CollectionsRow() {
  const items = collectionsWithCounts();

  return (
    <section id="collections" className="bg-bone py-24 sm:py-32">
      <div className="wrap">
        <div className="max-w-2xl">
          <h2 className="display text-[clamp(2.5rem,5.4vw,4.6rem)] text-obsidian">Choose by craft</h2>
          <p className="mt-5 max-w-lg text-[1.0625rem] leading-relaxed text-stone">
            Diamond, gold, polki and kundan each have their own character. Start with the one you are drawn to.
          </p>
        </div>

        <ul className="no-scrollbar -mx-[var(--gutter)] mt-16 flex snap-x gap-5 overflow-x-auto px-[var(--gutter)] pb-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-24">
          {items.map((c, i) => {
            const piece = c.lead;
            const byAppointment = !piece;
            return (
              <li key={c.slug} className={cn("w-[68%] shrink-0 snap-start sm:w-[42%] lg:w-auto", OFFSETS[i])}>
                <Link href={`/collections/${c.slug}`} className="group block">
                  <ArchFrame className="aspect-[3/4.3]" tone={byAppointment ? "ivory" : "gold"}>
                    {piece ? (
                      <div className="absolute inset-0 transition-transform duration-[1400ms] ease-silk group-hover:scale-[1.04]">
                        <ProductImage product={piece} sizes={ARCH_SIZES} quality={75} />
                      </div>
                    ) : (
                      <div className="absolute inset-0 bg-velvet">
                        <Lattice />
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-velvet from-20% via-velvet/60 via-55% to-velvet/15"
                          aria-hidden="true"
                        />
                        <div className="absolute inset-x-0 bottom-[15%] flex flex-col items-center gap-3 text-champagne-pale">
                          <IconGem size={30} strokeWidth={1} className="text-champagne" />
                          <span className="text-[0.9375rem]">By appointment</span>
                        </div>
                      </div>
                    )}
                  </ArchFrame>
                  <h3 className="mt-6 font-serif text-[1.75rem] font-medium leading-tight text-obsidian">{c.short}</h3>
                  <p className="mt-1.5 max-w-[22ch] text-[0.9375rem] leading-snug text-stone">{c.craft}</p>
                  <p className="link-quiet mt-3 inline-block text-[0.875rem] font-semibold text-obsidian">
                    {c.count > 0 ? `${pluralise(c.count, "piece")}, view the collection` : "Shown in private, view the collection"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
