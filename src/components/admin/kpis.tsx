"use client";

import { useMemo } from "react";
import { useToday, type AdminTab } from "@/components/admin/hooks";
import { IconChevron } from "@/components/icons";
import { useBookings } from "@/lib/bookings";
import { cn, formatCompactINR, pluralise } from "@/lib/format";
import { effectivePrice, resolveRecord, useAllProducts, useInventory } from "@/lib/inventory";
import { useOrders } from "@/lib/orders";

export interface AdminStats {
  stockValue: number;
  stockCount: number;
  reserved: number;
  sold: number;
  pieces: number;
  toConfirm: number;
  upcoming: number;
  ordersOpen: number;
  readyForTrial: number;
  overdue: number;
}

/** Everything the headline strip and the tab badges need, derived from the three stores. */
export function useAdminStats(): AdminStats {
  const products = useAllProducts();
  const inv = useInventory();
  const bookings = useBookings();
  const orders = useOrders();
  const today = useToday();

  return useMemo(() => {
    let stockValue = 0;
    let stockCount = 0;
    let reserved = 0;
    let sold = 0;
    for (const p of products) {
      const rec = resolveRecord(p, inv);
      if (rec.status === "Sold") {
        sold += 1;
        continue;
      }
      stockValue += effectivePrice(p, inv);
      stockCount += 1;
      if (rec.status === "Reserved for Viewing") reserved += 1;
    }
    const open = orders.filter((o) => o.stage !== "Delivered");
    return {
      stockValue,
      stockCount,
      reserved,
      sold,
      pieces: products.length,
      toConfirm: bookings.filter((b) => b.status === "requested").length,
      upcoming: bookings.filter((b) => (b.status === "confirmed" || b.status === "rescheduled") && b.date >= today).length,
      ordersOpen: open.length,
      readyForTrial: open.filter((o) => o.stage === "Ready for Trial").length,
      overdue: open.filter((o) => o.due < today).length,
    };
  }, [products, inv, bookings, orders, today]);
}

interface TileProps {
  label: string;
  value: string;
  detail: string;
  to: AdminTab;
  onOpen: (tab: AdminTab) => void;
  hero?: boolean;
  /** Extra classes for the grid cell, used to span columns on small screens. */
  cell?: string;
  /** A short flag beside the label when the count needs someone to act. */
  flag?: string;
}

function Tile({ label, value, detail, to, onOpen, hero, flag, cell }: TileProps) {
  return (
    <li className={cn("bg-white", cell)}>
      <button
        type="button"
        onClick={() => onOpen(to)}
        className="group flex h-full w-full flex-col items-start p-5 text-left transition-colors hover:bg-bone/60 sm:p-6"
      >
        <span className="flex w-full items-center justify-between gap-3 text-[0.875rem] font-semibold text-stone">
          {label}
          <IconChevron size={16} className="text-linen transition-colors group-hover:text-champagne-deep" />
        </span>
        <span className="mt-3 flex items-center gap-3">
          <span
            className={cn(
              "font-semibold leading-none tracking-tight text-obsidian",
              hero ? "text-[3.25rem]" : "text-[2.5rem]",
            )}
          >
            {value}
          </span>
          {flag ? (
            <span className="whitespace-nowrap rounded-full bg-champagne-pale px-2.5 py-1 text-[0.75rem] font-semibold leading-none text-champagne-deep">
              {flag}
            </span>
          ) : null}
        </span>
        <span className="mt-3 text-[0.875rem] leading-snug text-stone">{detail}</span>
      </button>
    </li>
  );
}

/**
 * Four headline numbers, one per area of the showroom. No sparklines or deltas: the demo has no
 * history to plot, and a made-up trend would look like data.
 */
export function KpiStrip({ stats, onOpen }: { stats: AdminStats; onOpen: (tab: AdminTab) => void }) {
  return (
    <section aria-label="Showroom at a glance">
      <ul className="grid grid-cols-2 gap-px overflow-hidden border border-linen bg-linen sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <Tile
          hero
          cell="col-span-2 sm:col-span-3 lg:col-span-1"
          label="Stock value"
          value={formatCompactINR(stats.stockValue)}
          detail={`${pluralise(stats.stockCount, "piece")} in the vault and on display, at current prices`}
          to="inventory"
          onOpen={onOpen}
        />
        <Tile
          label="Viewings to confirm"
          value={String(stats.toConfirm)}
          detail={stats.upcoming ? `${stats.upcoming} more confirmed and coming up` : "Nothing else scheduled"}
          to="appointments"
          onOpen={onOpen}
          flag={stats.toConfirm > 0 ? "Needs you" : undefined}
        />
        <Tile
          label="Bridal orders open"
          value={String(stats.ordersOpen)}
          detail={
            stats.overdue
              ? `${stats.overdue} past the promised date`
              : stats.readyForTrial
                ? `${stats.readyForTrial} ready for trial`
                : "None ready for trial yet"
          }
          to="orders"
          onOpen={onOpen}
          flag={stats.overdue > 0 ? "Running late" : undefined}
        />
        <Tile
          cell="col-span-2 sm:col-span-1"
          label="Held for viewings"
          value={String(stats.reserved)}
          detail={stats.reserved ? "Pieces set aside for a client" : "Nothing is being held"}
          to="inventory"
          onOpen={onOpen}
        />
      </ul>
    </section>
  );
}
