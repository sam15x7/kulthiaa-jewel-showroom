"use client";

import { IconChevron } from "@/components/icons";
import { cn } from "@/lib/format";
import { INVENTORY_STATUSES, type InventoryStatus } from "@/lib/types";

/**
 * Stock status colours. Sapphire, antique gold and ruby were validated together (see globals.css);
 * Sold is the context grey. Colour is never the only signal: every swatch sits beside the status name.
 */
export const STATUS_META: Record<InventoryStatus, { swatch: string; short: string; hint: string }> = {
  "In Vault": { swatch: "bg-vault", short: "In vault", hint: "Stored securely, not on the floor" },
  "On Display": { swatch: "bg-display", short: "On display", hint: "In a showroom case" },
  "Reserved for Viewing": { swatch: "bg-reserved", short: "Reserved", hint: "Held for a private viewing" },
  Sold: { swatch: "bg-sold", short: "Sold", hint: "No longer available" },
};

export function StatusDot({ status, className }: { status: InventoryStatus; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("inline-block size-2.5 shrink-0 rounded-full", STATUS_META[status].swatch, className)} />
  );
}

/** Thin segmented bar: one whole (the stock) split into its statuses. The chips beside it carry the names and counts. */
export function StatusBar({ counts }: { counts: Record<InventoryStatus, number> }) {
  const total = INVENTORY_STATUSES.reduce((sum, s) => sum + counts[s], 0);
  const label = `Stock by status: ${INVENTORY_STATUSES.map((s) => `${counts[s]} ${STATUS_META[s].short.toLowerCase()}`).join(", ")}`;
  return (
    <div role="img" aria-label={label} className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-linen/60">
      {total > 0
        ? INVENTORY_STATUSES.filter((s) => counts[s] > 0).map((s) => (
            <span
              key={s}
              title={`${STATUS_META[s].short}: ${counts[s]}`}
              className={cn("block h-full first:rounded-l-full last:rounded-r-full", STATUS_META[s].swatch)}
              style={{ flexGrow: counts[s], flexBasis: 0 }}
            />
          ))
        : null}
    </div>
  );
}

/** A native select dressed as a pill, so changing a status is one click and works with a keyboard. */
export function StatusSelect({
  sku,
  value,
  onChange,
  className,
}: {
  sku: string;
  value: InventoryStatus;
  onChange: (next: InventoryStatus) => void;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex items-center", className)}>
      <StatusDot status={value} className="pointer-events-none absolute left-3" />
      <select
        value={value}
        aria-label={`Status of ${sku}`}
        onChange={(e) => onChange(e.target.value as InventoryStatus)}
        className="h-9 appearance-none rounded-full border border-linen bg-white py-0 pl-8 pr-8 text-[0.8125rem] font-medium text-ink transition-colors hover:border-champagne-deep focus-visible:outline-champagne"
      >
        {INVENTORY_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <IconChevron dir="down" size={14} className="pointer-events-none absolute right-3 text-stone" />
    </span>
  );
}
