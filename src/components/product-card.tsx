import Link from "next/link";
import { LivePrice, ShortlistButton, StatusFlag } from "@/components/islands";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/format";
import type { Product } from "@/lib/types";

interface ProductCardProps {
  product: Product;
  sizes: string;
  className?: string;
  preload?: boolean;
  /** Aspect ratio of the photograph panel. */
  ratio?: "portrait" | "square" | "tall";
  /** Largest width in CSS pixels the photograph may be drawn at. See ProductImage. */
  cap?: number;
}

const RATIO = { portrait: "aspect-[4/5]", square: "aspect-square", tall: "aspect-[3/4]" } as const;

/** Server-renderable. Shortlist, availability flag and live price are small client islands. */
export function ProductCard({ product, sizes, className, preload, ratio = "portrait", cap }: ProductCardProps) {
  return (
    <article className={cn("group relative", className)}>
      <Link href={`/piece/${product.slug}`} className="block" aria-label={`${product.name}, SKU ${product.sku}`}>
        <div className={cn("relative overflow-hidden bg-bone transition-colors duration-500 group-hover:bg-linen/70", RATIO[ratio])}>
          <ProductImage product={product} sizes={sizes} preload={preload} cap={cap} />
        </div>
        <div className="pt-4">
          <p className="num text-[0.8125rem] font-medium text-stone">{product.sku}</p>
          <h3 className="mt-0.5 font-serif text-[1.45rem] font-medium leading-tight text-obsidian">{product.name}</h3>
          <LivePrice product={product} className="mt-1 block text-[1.3rem] text-obsidian" />
        </div>
      </Link>
      <div className="absolute right-3 top-3">
        <ShortlistButton sku={product.sku} name={product.name} />
      </div>
      <div className="pointer-events-none absolute left-3 top-3">
        <StatusFlag sku={product.sku} />
      </div>
    </article>
  );
}
