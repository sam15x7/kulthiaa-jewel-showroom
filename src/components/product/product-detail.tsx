import Link from "next/link";
import { IconChevron } from "@/components/icons";
import { Reveal } from "@/components/motion/reveal";
import { LivePrice, StatusFlag } from "@/components/islands";
import { ProductActions } from "@/components/product/product-actions";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductCard } from "@/components/product-card";
import { COLLECTION_BY_SLUG } from "@/lib/collections";
import { formatINR } from "@/lib/format";
import type { Product } from "@/lib/types";

const decimals = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });
const grams = (n: number) => `${decimals.format(n)} g`;
const carats = (n: number) => `${decimals.format(n)} ct`;

/** Pieces nobody has reserved or sold read as available to view. Only a person in the vault can change that. */
function vaultStatus(product: Product): string {
  if (product.status === "Sold") return "Sold";
  if (product.status === "Reserved for Viewing") return "Reserved for viewing";
  return "Available to view";
}

function certification(product: Product): string {
  const parts: string[] = [];
  if (product.igiCertNo) parts.push(`IGI ${product.igiCertNo}`);
  if (product.huid) parts.push(`BIS HUID ${product.huid}`);
  if (parts.length) return parts.join(", ");
  return product.hasCertificate ? "On file, shared at viewing" : "Shared at viewing";
}

/** The Swiss-watch ledger: six fixed rows, always in the same order, so two pieces compare line by line. */
function ledgerRows(product: Product, collectionName: string): Array<[string, string]> {
  const s = product.specs;
  const metal = [s?.goldPurity, s?.goldWeightG !== undefined ? grams(s.goldWeightG) : null].filter(Boolean).join(", ");
  const stone = s?.diamondCt !== undefined ? carats(s.diamondCt) : "None listed";
  return [
    ["Reference", product.sku],
    ["Collection", collectionName],
    ["Metal & weight", metal || "Confirmed at viewing"],
    ["Diamond / stone", stone],
    ["Certification", certification(product)],
    ["Vault status", vaultStatus(product)],
  ];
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
  const rows = ledgerRows(product, collection?.name ?? product.collection);
  const breakup = breakupRows(product);

  return (
    <article>
      <div className="wrap pb-28 pt-8 sm:pt-12">
        <nav aria-label="Breadcrumb" className="label mb-10 !text-[0.625rem] !tracking-[0.2em] text-stone">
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

        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <ProductGallery product={product} />

          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="label !text-[0.625rem] text-champagne-deep">
              {product.category}
            </p>
            <h1 className="display mt-4 text-[clamp(2.4rem,4.4vw,3.8rem)] text-obsidian">{product.name}</h1>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <LivePrice product={product} className="text-[2.4rem] font-light text-obsidian" />
              <StatusFlag status={product.status} />
            </div>
            <p className="mt-1 text-[0.8125rem] text-stone">Listed price in Indian rupees. Final figures are confirmed at viewing.</p>

            <dl className="mt-9 border-t border-obsidian/10 text-[0.9375rem]" aria-label="Specification">
              {rows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[8.5rem_1fr] items-baseline gap-4 border-b border-obsidian/10 py-3.5">
                  <dt className="label !text-[0.625rem] text-stone">{label}</dt>
                  <dd className="num text-obsidian">{value}</dd>
                </div>
              ))}
            </dl>

            {product.description ? <p className="mt-7 max-w-prose leading-relaxed text-stone">{product.description}</p> : null}

            {breakup.length ? (
              <details className="group mt-2 border-b border-obsidian/10">
                <summary className="label flex min-h-12 cursor-pointer list-none items-center justify-between !text-[0.625rem] text-obsidian [&::-webkit-details-marker]:hidden">
                  Price breakup
                  <IconChevron dir="down" size={16} className="transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <dl className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-2.5 pb-5 text-[0.9375rem]">
                  {breakup.map(([label, amount, rule]) => (
                    <div
                      key={label}
                      className={rule ? "col-span-2 mt-1 grid grid-cols-subgrid border-t border-obsidian/10 pt-3" : "contents"}
                    >
                      <dt className="text-stone">{label}</dt>
                      <dd className="num text-right text-obsidian">{formatINR(amount)}</dd>
                    </div>
                  ))}
                  <div className="col-span-2 mt-1 grid grid-cols-subgrid border-t border-obsidian/60 pt-3">
                    <dt className="text-obsidian">Price</dt>
                    <dd className="num text-right text-obsidian">{formatINR(product.price)}</dd>
                  </div>
                </dl>
              </details>
            ) : null}

            <div className="mt-8">
              <ProductActions product={product} />
            </div>
          </div>
        </div>
      </div>

      {related.length ? (
        <section className="cv-auto border-t border-obsidian/10 bg-bone py-24">
          <div className="wrap">
            <Reveal as="h2" className="display text-[clamp(2rem,3.6vw,3rem)] text-obsidian">More from {collection?.short ?? "this collection"}</Reveal>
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
