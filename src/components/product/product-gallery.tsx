"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/format";
import type { Product } from "@/lib/types";

/**
 * The studio photographs are shot on plain white or black. They are matted on Ivory with generous
 * padding and multiplied into it, so a jewel always sits on a gallery wall and never touches the edge.
 */
export function ProductGallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const count = product.images.length;

  return (
    <div>
      <div className="relative aspect-[4/5] overflow-hidden bg-ivory ring-1 ring-inset ring-obsidian/10">
        <ProductImage
          product={product}
          index={active}
          sizes="(min-width: 1024px) 640px, 100vw"
          quality={85}
          preload
          fit="contain"
          mat="p-10 md:p-16"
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
                  "relative block aspect-square w-full overflow-hidden bg-ivory ring-1 ring-inset transition-shadow duration-300",
                  i === active ? "ring-obsidian" : "ring-obsidian/10 hover:ring-champagne-deep",
                )}
              >
                <ProductImage product={product} index={i} sizes="120px" quality={60} mat="p-2" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
