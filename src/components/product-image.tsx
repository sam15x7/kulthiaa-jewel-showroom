import Image from "next/image";
import { cn } from "@/lib/format";
import type { Product } from "@/lib/types";

interface ProductImageProps {
  product: Pick<Product, "images" | "name" | "sku">;
  /** The `sizes` attribute describing how wide the image renders. Required so the right file is chosen. */
  sizes: string;
  index?: number;
  className?: string;
  preload?: boolean;
  /** Fallback for a photograph with no sampled backdrop colour: blend its white into the panel behind. */
  blend?: boolean;
  fit?: "cover" | "contain";
  quality?: 60 | 75 | 85;
  /**
   * Largest width in CSS pixels the photograph itself may be drawn at. The panel behind still fills the
   * parent. The house photographs are small files, so large panels show them centred at a size
   * where they stay sharp instead of enlarging them to fit.
   */
  cap?: number;
  /** Padding inside the panel, in Tailwind classes. Used for the mat on the piece page. */
  mat?: string;
  /** Lazy loading below the fold. */
  lazy?: boolean;
}

/**
 * Fills its positioned parent. The house photographs its pieces on a plain studio backdrop, black for the
 * necklace sets and white for the bracelet and ring. Every photograph brings its own panel: a layer in the exact
 * backdrop colour sampled from the file, so the picture reads as a jewel resting on velvet (or on white) at any
 * aspect ratio, with no visible edge. A piece with no photograph gets a quiet hairline plate, never a stock icon.
 */
export function ProductImage({ product, sizes, index = 0, className, preload, blend = true, fit = "contain", quality = 75, cap, mat, lazy }: ProductImageProps) {
  const img = product.images[index];

  if (!img) {
    return (
      <div role="img" aria-label={`${product.name}, SKU ${product.sku}. Photograph to follow.`} className={cn("absolute inset-0 grid place-items-center bg-bone", className)}>
        <div className="grid place-items-center border border-champagne/50 px-6 py-8 text-center">
          <span className="label !text-[0.625rem] text-champagne-deep">Photograph to follow</span>
          <span className="price mt-2 text-[1.2rem] text-obsidian/70">{product.sku}</span>
        </div>
      </div>
    );
  }

  const panel = img.bg;
  const photo = (
    <Image
      src={img.src}
      alt={img.alt ?? `${product.name}, SKU ${product.sku}`}
      fill
      sizes={sizes}
      quality={quality}
      preload={preload}
      loading={preload ? undefined : lazy === false ? "eager" : "lazy"}
      className={cn(fit === "contain" ? "object-contain" : "object-cover", !panel && blend && "mix-blend-multiply", className)}
    />
  );

  const placed = cap ? (
    <div className="absolute inset-0 grid place-items-center">
      <div className="relative w-full" style={{ maxWidth: cap, aspectRatio: `${img.width} / ${img.height}` }}>
        {photo}
      </div>
    </div>
  ) : mat ? (
    <div className={cn("absolute inset-0", mat)}>
      <div className="relative size-full">{photo}</div>
    </div>
  ) : (
    photo
  );

  if (!panel) return placed;
  return (
    <div className="absolute inset-0" style={{ backgroundColor: panel }}>
      {placed}
    </div>
  );
}
