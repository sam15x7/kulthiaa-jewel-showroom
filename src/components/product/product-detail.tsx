import Link from "next/link";
import { CertificationBadges } from "@/components/certification-badges";
import { IconChevron } from "@/components/icons";
import { LivePrice, StatusFlag, WhilePriceUnchanged } from "@/components/islands";
import { ProductActions } from "@/components/product/product-actions";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductCard } from "@/components/product-card";
import { COLLECTION_BY_SLUG } from "@/lib/collections";
import { formatINR } from "@/lib/format";
import type { Product, ProductSpecs } from "@/lib/types";

const decimals = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });
const grams = (n: number) => `${decimals.format(n)} g`;
const carats = (n: number) => `${decimals.format(n)} ct`;

/** The figures the official product page publishes, in the order a buyer asks about them. */
function specRows(specs?: ProductSpecs): Array<[string, string]> {
  if (!specs) return [];
  const rows: Array<[string, string]> = [];
  if (specs.goldPurity || specs.goldWeightG !== undefined) {
    rows.push(["Gold", [specs.goldPurity, specs.goldWeightG !== undefined ? grams(specs.goldWeightG) : null].filter(Boolean).join(", ")]);
  }
  if (specs.diamondCt !== undefined) rows.push(["Diamonds", carats(specs.diamondCt)]);
  if (specs.grossWeightG !== undefined) rows.push(["Gross weight", grams(specs.grossWeightG)]);
  return rows;
}

function breakupRows(product: Product): Array<[string, number, boolean?]> {
  const b = product.specs?.breakup;
  if (!b || b.subtotal === undefined || b.gst === undefined) return [];
  const rows: Array<[string, number, boolean?]> = [];
  if (b.gold !== undefined) rows.push(["Gold", b.gold]);
  if (b.diamond !== undefined) rows.push(["Diamonds", b.diamond]);
  if (b.stone) rows.push(["Gemstones", b.stone]);
  if (b.making !== undefined) rows.push(["Making", b.making]);
  rows.push(["Total before GST", b.subtotal, true]);
  rows.push([b.gstRate ? `GST at ${b.gstRate}%` : "GST", b.gst]);
  return rows;
}

export function ProductDetail({ product, related }: { product: Product; related: Product[] }) {
  const collection = COLLECTION_BY_SLUG.get(product.collection);
  const specs = specRows(product.specs);
  const breakup = breakupRows(product);
  const withStones =
    (product.specs?.diamondCt ?? 0) > 0 || ["diamond", "taraash-polki", "signature-bridal"].includes(product.collection);

  return (
    <article>
      <div className="wrap pb-24 pt-8 sm:pt-12">
        <nav aria-label="Breadcrumb" className="mb-8 text-[0.875rem] text-stone">
          <ol className="flex flex-wrap items-center gap-x-2">
            <li>
              <Link href="/catalog" className="link-quiet">
                Catalogue
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={`/collections/${product.collection}`} className="link-quiet">
                {collection?.name ?? product.collection}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-obsidian">
              {product.sku}
            </li>
          </ol>
        </nav>

        <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
          <ProductGallery product={product} />

          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="num text-[0.9375rem] font-medium text-champagne-deep">
              {product.skuDerived ? "Reference" : "SKU"} {product.sku}
            </p>
            <h1 className="display mt-3 text-[clamp(2.4rem,4.4vw,3.8rem)] text-obsidian">{product.name}</h1>
            <p className="mt-2 text-[0.9375rem] text-stone">
              {product.category}, {collection?.name ?? product.collection}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <LivePrice product={product} className="text-[2.2rem] text-obsidian" />
              <StatusFlag sku={product.sku} />
            </div>
            <p className="mt-1 text-[0.8125rem] text-stone">Listed price in Indian rupees. Final figures are confirmed at viewing.</p>

            <div className="mt-8 border-y border-linen py-6">
              <CertificationBadges purity={product.specs?.goldPurity} withStones={withStones} />
              <p className="mt-4 text-[0.8125rem] text-stone">
                Hallmark and certificate details are shared when you view the piece.
              </p>
            </div>

            {specs.length ? (
              <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-10 gap-y-3 text-[0.9375rem]">
                {specs.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-stone">{label}</dt>
                    <dd className="num text-obsidian">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : product.description ? (
              <p className="mt-8 max-w-prose leading-relaxed text-stone">{product.description}</p>
            ) : collection ? (
              <p className="mt-8 max-w-prose leading-relaxed text-stone">{collection.craft}</p>
            ) : null}

            {breakup.length ? (
              <WhilePriceUnchanged product={product}>
                <details className="group mt-6 border-t border-linen">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[0.9375rem] font-semibold text-obsidian [&::-webkit-details-marker]:hidden">
                    Price breakup
                    <IconChevron dir="down" size={18} className="transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-2.5 pb-4 text-[0.9375rem]">
                    {breakup.map(([label, amount, rule]) => (
                      <div
                        key={label}
                        className={rule ? "col-span-2 mt-1 grid grid-cols-subgrid border-t border-linen pt-3" : "contents"}
                      >
                        <dt className="text-stone">{label}</dt>
                        <dd className="num text-right text-obsidian">{formatINR(amount)}</dd>
                      </div>
                    ))}
                    <div className="col-span-2 mt-1 grid grid-cols-subgrid border-t border-obsidian/70 pt-3 font-semibold">
                      <dt className="text-obsidian">Price</dt>
                      <dd className="num text-right text-obsidian">{formatINR(product.price)}</dd>
                    </div>
                  </dl>
                </details>
              </WhilePriceUnchanged>
            ) : null}

            <div className="mt-8">
              <ProductActions product={product} />
            </div>
          </div>
        </div>
      </div>

      {related.length ? (
        <section className="border-t border-linen bg-bone py-20">
          <div className="wrap">
            <h2 className="display text-[clamp(2rem,3.6vw,3rem)] text-obsidian">More from {collection?.short ?? "this collection"}</h2>
            <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.sku} product={p} sizes="(min-width: 1024px) 22vw, 46vw" />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
