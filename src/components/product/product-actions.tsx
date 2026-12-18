"use client";

import { BookButton } from "@/components/booking/book-button";
import { IconWhatsApp } from "@/components/icons";
import { ShortlistButton } from "@/components/islands";
import type { Product } from "@/lib/types";
import { productInquiryLink } from "@/lib/whatsapp";

/**
 * One decisive action, then two quiet ones. Every link carries the exact SKU, and the WhatsApp message
 * carries the price the vault shows right now.
 */
export function ProductActions({ product }: { product: Product }) {
  return (
    <div className="grid gap-3">
      <BookButton intent={{ skus: [product.sku] }} className="btn btn-ink w-full">
        Request private viewing
      </BookButton>
      <div className="grid gap-3 sm:grid-cols-2">
        <a
          href={productInquiryLink({ name: product.name, sku: product.sku, price: product.price })}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-line w-full"
          data-testid="whatsapp-inquiry"
        >
          <IconWhatsApp size={18} /> WhatsApp concierge
        </a>
        <ShortlistButton sku={product.sku} name={product.name} variant="text" className="w-full" />
      </div>
    </div>
  );
}
