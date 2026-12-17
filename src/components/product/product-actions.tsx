"use client";

import { BookButton } from "@/components/booking/book-button";
import { IconWhatsApp } from "@/components/icons";
import { ShortlistButton } from "@/components/islands";
import { effectivePrice, useInventory } from "@/lib/inventory";
import type { Product } from "@/lib/types";
import { productInquiryLink } from "@/lib/whatsapp";

/**
 * The two high-ticket calls to action. Both carry the exact SKU, and the WhatsApp message
 * carries the current price (including any edit the owner made in the portal).
 */
export function ProductActions({ product }: { product: Product }) {
  const inv = useInventory();
  const price = effectivePrice(product, inv);
  return (
    <div className="grid gap-3">
      <BookButton intent={{ skus: [product.sku] }} className="btn btn-ink w-full">
        Book private viewing
      </BookButton>
      <a
        href={productInquiryLink({ name: product.name, sku: product.sku, price })}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-line w-full"
        data-testid="whatsapp-inquiry"
      >
        <IconWhatsApp size={20} /> Inquire on WhatsApp
      </a>
      <ShortlistButton sku={product.sku} name={product.name} variant="text" className="justify-center" />
    </div>
  );
}
