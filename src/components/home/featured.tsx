import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { Reveal, RevealGroup } from "@/components/motion/reveal";
import { homePicks } from "@/lib/products";
import type { Product } from "@/lib/types";

/** The five most valuable photographed pieces, laid out as an editorial spread. */
export function Featured({ products }: { products: Product[] }) {
  const pieces = homePicks(products).featured;
  if (pieces.length === 0) return null;
  const [lead, ...rest] = pieces;

  return (
    <section id="selected" className="cv-auto bg-ivory py-28 sm:py-36">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal as="h2" className="display text-[clamp(2.6rem,5.6vw,4.8rem)] text-obsidian">
            Selected pieces
          </Reveal>
          <Link href="/catalog" className="label link-edit pb-2 !text-[0.625rem] text-obsidian">
            View the full catalogue
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>

        <RevealGroup className="mt-14 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-12 lg:gap-x-8">
          <Reveal className="col-span-2 lg:col-span-6 lg:row-span-2">
            <ProductCard product={lead} ratio="tall" cap={580} sizes="(min-width: 1024px) 46vw, 100vw" />
          </Reveal>
          {rest.map((p) => (
            <Reveal key={p.sku} className="lg:col-span-3">
              <ProductCard product={p} ratio="portrait" sizes="(min-width: 1024px) 22vw, 46vw" />
            </Reveal>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
