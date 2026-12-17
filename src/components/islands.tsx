"use client";

import type { ReactNode } from "react";
import { IconGem } from "@/components/icons";
import { cn, formatINR } from "@/lib/format";
import { effectivePrice, useInventory, useStorefrontStatuses } from "@/lib/inventory";
import { toggleShortlist, useShortlist } from "@/lib/shortlist";
import type { Product } from "@/lib/types";

/**
 * Small client islands. They read browser-only state (shortlist, owner edits made in the admin)
 * and render the static value on the server and during hydration, so markup never mismatches.
 */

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
      <button
        type="button"
        onClick={() => toggleShortlist(sku)}
        aria-pressed={active}
        className={cn(
          "inline-flex min-h-12 items-center gap-2.5 border-b border-transparent px-1 text-[0.9375rem] font-semibold text-obsidian transition-colors hover:border-champagne-deep",
          className,
        )}
      >
        <IconGem size={20} filled={active} className={active ? "text-champagne-deep" : ""} />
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
        "flex size-11 items-center justify-center rounded-full bg-ivory/90 text-obsidian shadow-sm backdrop-blur transition-colors hover:bg-ivory",
        active && "text-champagne-deep",
        className,
      )}
    >
      <IconGem size={20} filled={active} />
    </button>
  );
}

export function LivePrice({ product, className }: { product: Pick<Product, "sku" | "price">; className?: string }) {
  const inv = useInventory();
  return <span className={cn("price", className)}>{formatINR(effectivePrice(product, inv))}</span>;
}

/** Renders its children only while the owner has not changed this piece's price in the portal. */
export function WhilePriceUnchanged({ product, children }: { product: Pick<Product, "sku" | "price">; children: ReactNode }) {
  const inv = useInventory();
  return effectivePrice(product, inv) === product.price ? <>{children}</> : null;
}

export function StatusFlag({ sku, className }: { sku: string; className?: string }) {
  const statuses = useStorefrontStatuses();
  const status = statuses[sku];
  if (!status) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tracking-wide",
        status === "Sold" ? "bg-obsidian text-ivory" : "bg-champagne-pale text-obsidian",
        className,
      )}
    >
      {status === "Sold" ? "Sold" : "Reserved for a viewing"}
    </span>
  );
}
