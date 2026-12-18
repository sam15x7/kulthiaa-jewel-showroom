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

/** Server-renderable. Only the shortlist control is a client island. */
export function ProductCard({ product, sizes, className, preload, ratio = "portrait", cap }: ProductCardProps) {
  return (
    <article className={cn("group relative", className)}>
      <Link href={`/piece/${product.slug}`} className="block" aria-label={`${product.name}, SKU ${product.sku}`}>
        <div className={cn("relative overflow-hidden bg-bone ring-1 ring-inset ring-obsidian/10", RATIO[ratio])}>
          <div className="absolute inset-0 transition-transform duration-[900ms] ease-silk group-hover:scale-[1.04]">
            <ProductImage product={product} sizes={sizes} preload={preload} cap={cap} />
          </div>
        </div>
        <div className="pt-5">
          <p className="label !text-[0.625rem] text-stone">{product.sku}</p>
          <h3 className="mt-1.5 font-serif text-[1.5rem] font-light leading-tight tracking-[-0.01em] text-obsidian">{product.name}</h3>
          <LivePrice product={product} className="mt-1.5 block text-[1.2rem] text-obsidian/80" />
        </div>
      </Link>
      <div className="absolute right-3 top-3">
        <ShortlistButton sku={product.sku} name={product.name} />
      </div>
      <div className="pointer-events-none absolute left-3 top-3">
        <StatusFlag status={product.status} />
      </div>
    </article>
  );
}
