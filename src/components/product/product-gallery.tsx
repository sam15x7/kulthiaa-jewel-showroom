"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductGallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const count = product.images.length;

  return (
    <div>
      <div className="relative aspect-[4/5] overflow-hidden bg-bone">
        <ProductImage
          product={product}
          index={active}
          sizes="(min-width: 1024px) 560px, 100vw"
          quality={85}
          preload
          fit="contain"
          cap={560}
        />
      </div>
      {count > 1 ? (
        <ul className="mt-3 grid grid-cols-5 gap-3 sm:grid-cols-6" aria-label="More photographs">
          {product.images.map((img, i) => (
            <li key={img.src}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photograph ${i + 1} of ${count}`}
                aria-current={i === active}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden bg-bone ring-1 ring-inset transition-shadow",
                  i === active ? "ring-obsidian" : "ring-linen hover:ring-champagne-deep",
                )}
              >
                <ProductImage product={product} index={i} sizes="120px" quality={60} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
