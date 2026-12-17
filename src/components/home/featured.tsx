import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { homePicks } from "@/lib/products";

/** The five most valuable photographed pieces, laid out as an editorial spread. */
export function Featured() {
  const pieces = homePicks().featured;
  if (pieces.length === 0) return null;
  const [lead, ...rest] = pieces;

  return (
    <section id="selected" className="bg-ivory py-24 sm:py-32">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="display text-[clamp(2.5rem,5.4vw,4.6rem)] text-obsidian">Selected pieces</h2>
          <Link href="/catalog" className="link-quiet pb-2 text-[0.9375rem] font-semibold text-obsidian">
            View the full catalogue
          </Link>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-12 lg:gap-x-8">
          <div className="col-span-2 lg:col-span-6 lg:row-span-2">
            <ProductCard
              product={lead}
              ratio="tall"
              preload={false}
              cap={580}
              sizes="(min-width: 1024px) 46vw, 100vw"
            />
          </div>
          {rest.map((p) => (
            <div key={p.sku} className="lg:col-span-3">
              <ProductCard product={p} ratio="portrait" sizes="(min-width: 1024px) 22vw, 46vw" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
