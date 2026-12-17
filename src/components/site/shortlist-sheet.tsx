"use client";

import { useBooking } from "@/components/booking/booking-provider";
import { IconClose, IconGem, IconWhatsApp } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { Sheet } from "@/components/sheet";
import { formatINR } from "@/lib/format";
import { effectivePrice, useAllProducts, useInventory } from "@/lib/inventory";
import { clearShortlist, removeFromShortlist, useShortlist } from "@/lib/shortlist";
import type { Product } from "@/lib/types";
import { shortlistInquiryText, waLink } from "@/lib/whatsapp";
import Link from "next/link";

export function ShortlistSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const list = useShortlist();
  const all = useAllProducts();
  const inv = useInventory();
  const { openBooking } = useBooking();

  const items = list
    .map((sku) => all.find((p) => p.sku === sku))
    .filter((p): p is Product => Boolean(p))
    .map((p) => ({ ...p, price: effectivePrice(p, inv) }));

  return (
    <Sheet open={open} onClose={onClose} label="Your shortlist" panelClassName="max-w-[30rem]">
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-linen px-6 pb-4 pt-5">
          <div>
            <p className="eyebrow">Your shortlist</p>
            <p className="mt-0.5 font-serif text-[1.35rem] leading-tight text-obsidian">
              {items.length ? `${items.length} ${items.length === 1 ? "piece" : "pieces"} saved` : "Nothing saved yet"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortlist"
            className="-mr-2 flex size-11 items-center justify-center hover:text-champagne-deep"
          >
            <IconClose />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          {items.length ? (
            <ul className="divide-y divide-linen border-y border-linen">
              {items.map((p) => (
                <li key={p.sku} className="flex items-center gap-4 py-4">
                  <Link
                    href={`/piece/${p.slug}`}
                    onClick={onClose}
                    className="relative size-20 shrink-0 bg-bone"
                    aria-label={`View ${p.name}, SKU ${p.sku}`}
                  >
                    <ProductImage product={p} sizes="80px" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="num text-[0.8125rem] text-stone">{p.sku}</p>
                    <p className="truncate font-serif text-[1.25rem] leading-tight text-obsidian">{p.name}</p>
                    <p className="price text-[1.05rem] text-obsidian">{formatINR(p.price)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromShortlist(p.sku)}
                    aria-label={`Remove ${p.sku} from shortlist`}
                    className="flex size-10 items-center justify-center text-stone hover:text-obsidian"
                  >
                    <IconClose size={18} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-10 text-center">
              <IconGem size={36} className="mx-auto text-champagne-deep" strokeWidth={1} />
              <p className="mx-auto mt-4 max-w-xs font-serif text-[1.45rem] leading-snug text-obsidian">
                Save the pieces you love and we will have them ready for your viewing.
              </p>
              <Link href="/catalog" onClick={onClose} className="btn btn-line mt-6">
                Browse the catalogue
              </Link>
            </div>
          )}
        </div>

        {items.length ? (
          <footer className="grid gap-3 border-t border-linen px-6 py-4">
            <button
              type="button"
              className="btn btn-ink"
              onClick={() => {
                onClose();
                openBooking({ skus: items.map((p) => p.sku) });
              }}
            >
              Book a viewing for these pieces
            </button>
            <a
              className="btn btn-line"
              href={waLink(shortlistInquiryText(items))}
              target="_blank"
              rel="noopener noreferrer"
            >
              <IconWhatsApp size={20} /> Ask about these on WhatsApp
            </a>
            <button type="button" onClick={clearShortlist} className="mx-auto text-[0.8125rem] text-stone link-quiet">
              Clear shortlist
            </button>
          </footer>
        ) : null}
      </div>
    </Sheet>
  );
}
