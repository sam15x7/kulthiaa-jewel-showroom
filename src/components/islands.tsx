"use client";

import { cn, formatINR } from "@/lib/format";
import { toggleShortlist, useShortlist } from "@/lib/shortlist";
import type { InventoryStatus, Product } from "@/lib/types";

/**
 * Small client islands. Shortlist lives in this browser; everything else (price, availability) now arrives
 * from the server with the product, so the storefront always shows what the vault holds.
 */

function Mark({ active }: { active: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true" focusable="false">
      {active ? <path d="M2 7.4l3.2 3.2L12 3.6" /> : <path d="M7 1.5v11M1.5 7h11" />}
    </svg>
  );
}

export function ShortlistButton({
  sku,
  name,
  className,
  variant = "icon",
}: {
  sku: string;
  name: string;
  className?: string;
  variant?: "icon" | "text";
}) {
  const list = useShortlist();
  const active = list.includes(sku);
  if (variant === "text") {
    return (
      <button type="button" onClick={() => toggleShortlist(sku)} aria-pressed={active} className={cn("btn btn-line", active && "!border-champagne-deep !text-champagne-deep", className)}>
        <Mark active={active} />
        {active ? "On your shortlist" : "Add to shortlist"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => toggleShortlist(sku)}
      aria-pressed={active}
      aria-label={active ? `Remove ${name} (${sku}) from your shortlist` : `Add ${name} (${sku}) to your shortlist`}
      className={cn(
        "flex size-10 items-center justify-center border bg-alabaster/95 text-obsidian transition-colors duration-300 hover:bg-obsidian hover:text-ivory",
        active ? "border-champagne-deep text-champagne-deep" : "border-obsidian/20",
        className,
      )}
    >
      <Mark active={active} />
    </button>
  );
}

export function LivePrice({ product, className }: { product: Pick<Product, "price">; className?: string }) {
  return <span className={cn("price", className)}>{formatINR(product.price)}</span>;
}

/** Only Reserved for Viewing and Sold are ever public, and only after a person set them in the vault. */
export function StatusFlag({ status, className }: { status?: InventoryStatus; className?: string }) {
  if (status !== "Sold" && status !== "Reserved for Viewing") return null;
  return (
    <span
      className={cn(
        "label inline-flex items-center border px-2.5 py-1.5 !text-[0.625rem]",
        status === "Sold" ? "border-obsidian bg-obsidian text-ivory" : "border-champagne-deep bg-alabaster/95 text-champagne-deep",
        className,
      )}
    >
      {status === "Sold" ? "Sold" : "Reserved"}
    </span>
  );
}
