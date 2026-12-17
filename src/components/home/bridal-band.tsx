import Link from "next/link";
import { BookButton } from "@/components/booking/book-button";
import { LivePrice } from "@/components/islands";
import { ProductImage } from "@/components/product-image";
import { homePicks } from "@/lib/products";

/**
 * Four bridal sets, photographed by the house on black, tiled edge to edge so they read as one
 * vault wall. The house's wide banners are kept for the hero; these are its own sharp product
 * photographs, so each tile links straight to its piece.
 */
export function BridalBand() {
  const pieces = homePicks().bridal;

  return (
    <section id="bridal" className="bg-obsidian text-ivory">
      <div className="grid lg:grid-cols-2">
        {pieces.length > 0 ? (
          <ul className="grid grid-cols-2 gap-px bg-ivory/10">
            {pieces.map((p) => (
              <li key={p.sku} className="bg-black">
                <Link
                  href={`/piece/${p.slug}`}
                  aria-label={`${p.name}, SKU ${p.sku}`}
                  className="group block focus-visible:outline-offset-[-3px]"
                >
                  <div className="relative aspect-square overflow-hidden">
                    <div className="absolute inset-0 transition-transform duration-[1400ms] ease-silk group-hover:scale-[1.04]">
                      <ProductImage product={p} sizes="(min-width: 1024px) 25vw, 50vw" cap={520} />
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 px-4 pb-4 pt-1 sm:px-6 sm:pb-5">
                    <span className="num text-[0.8125rem] text-ivory/70">{p.sku}</span>
                    <LivePrice product={p} className="text-[1.05rem] text-ivory" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="min-h-[26rem] bg-velvet lg:min-h-[44rem]" aria-hidden="true" />
        )}

        <div className="flex items-center px-[var(--gutter)] py-20 lg:px-20 xl:px-28">
          <div className="max-w-lg">
            <h2 className="display text-[clamp(2.4rem,5vw,4.2rem)] text-ivory">Bridal, made with you</h2>
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ivory/80">
              Bring your lehenga swatch, the pieces you already own and your wedding date. We will help you choose from
              the Signature and Taraash collections, or have a set made to order with our karigars. Each stage of a
              commission is followed in the showroom and sent to you on WhatsApp.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <BookButton intent={{ occasion: "Bridal" }} className="btn btn-gold">
                Book a bridal consultation
              </BookButton>
              <Link href="/collections/signature-bridal" className="btn btn-line-light">
                See Signature Bridal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
