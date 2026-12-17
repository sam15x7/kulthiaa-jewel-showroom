"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { AppointmentQueue } from "@/components/admin/appointment-queue";
import { ADMIN_TABS, useAdminTab, type AdminTab } from "@/components/admin/hooks";
import { InventoryManager } from "@/components/admin/inventory-manager";
import { KpiStrip, useAdminStats, type AdminStats } from "@/components/admin/kpis";
import { OrderBoard } from "@/components/admin/order-board";
import { IconClose, IconExternal, IconRefresh } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Sheet } from "@/components/sheet";
import { resetBookings } from "@/lib/bookings";
import { cn } from "@/lib/format";
import { resetInventory } from "@/lib/inventory";
import { resetOrders } from "@/lib/orders";
import { useHydrated } from "@/lib/persisted-store";

export function AdminApp() {
  const ready = useHydrated();
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-ivory">
      <header className="bg-obsidian text-ivory">
        <div className="wrap flex h-14 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/" aria-label="Kulthiaa Jewel storefront" className="flex shrink-0 items-center">
              <Logo tone="light" className="max-h-9 w-auto text-[1.25rem]!" />
            </Link>
            <span aria-hidden="true" className="hidden h-5 w-px bg-ivory/25 sm:block" />
            <p className="hidden truncate text-[0.9375rem] text-ivory/85 sm:block">Showroom portal</p>
          </div>
          <div className="flex items-center gap-5 text-[0.875rem]">
            <span className="hidden items-center gap-2 text-ivory/70 md:inline-flex">
              <span aria-hidden="true" className="size-2 rounded-full bg-champagne" />
              Saved in this browser
            </span>
            <Link href="/" className="inline-flex items-center gap-1.5 text-ivory/90 underline-offset-4 hover:text-champagne hover:underline">
              Storefront
              <IconExternal size={14} />
            </Link>
          </div>
        </div>
      </header>

      <div className="border-b border-linen bg-bone">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5 text-[0.8125rem] leading-snug text-stone">
          <p>
            <span className="font-semibold text-ink">Design concept, sample data.</span> Not an official Kulthiaa Jewel
            tool. Clients, orders and certificate numbers here are fictional, and changes stay in this browser only.
          </p>
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-1.5 font-semibold text-champagne-deep underline underline-offset-4 hover:text-obsidian"
          >
            <IconRefresh size={14} />
            Reset demo data
          </button>
        </div>
      </div>

      <main id="main" className="wrap pb-24 pt-8 sm:pt-10">
        <h1 className="font-serif text-[clamp(2.25rem,4vw,3.25rem)] leading-none text-obsidian">Showroom portal</h1>
        <p className="mt-3 max-w-2xl text-[1rem] text-stone">
          Stock, bridal orders at the karigar, and private viewings, in one place.
        </p>
        <div className="mt-8">{ready ? <Portal /> : <PortalSkeleton />}</div>
      </main>

      <ResetSheet open={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  );
}

function PortalSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading showroom data">
      <div className="grid grid-cols-2 gap-px border border-linen bg-linen sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn("h-36 bg-white", i === 0 && "col-span-2 sm:col-span-3 lg:col-span-1", i === 3 && "col-span-2 sm:col-span-1")} />
        ))}
      </div>
      <div className="mt-10 h-12 border-b border-linen" />
      <div className="mt-8 h-96 border border-linen bg-white/60" />
    </div>
  );
}

const TAB_LABELS: Record<AdminTab, string> = {
  inventory: "Inventory",
  orders: "Bridal orders",
  appointments: "Appointments",
};

function tabBadge(tab: AdminTab, stats: AdminStats): { text: string; attention: boolean } {
  if (tab === "inventory") return { text: String(stats.pieces), attention: false };
  if (tab === "orders") return { text: String(stats.ordersOpen), attention: stats.overdue > 0 };
  return stats.toConfirm > 0
    ? { text: `${stats.toConfirm} to confirm`, attention: true }
    : { text: String(stats.upcoming), attention: false };
}

function Portal() {
  const [tab, setTab] = useAdminTab();
  const stats = useAdminStats();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = ADMIN_TABS.length - 1;
    const target =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1) : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (target === null) return;
    e.preventDefault();
    const next = ADMIN_TABS[target];
    setTab(next);
    refs.current[next]?.focus();
  }

  return (
    <>
      <KpiStrip stats={stats} onOpen={setTab} />

      <div role="tablist" aria-label="Portal sections" className="mt-10 flex gap-6 overflow-x-auto border-b border-linen sm:gap-9 no-scrollbar">
        {ADMIN_TABS.map((id, i) => {
          const selected = tab === id;
          const badge = tabBadge(id, stats);
          return (
            <button
              key={id}
              ref={(el) => {
                refs.current[id] = el;
              }}
              role="tab"
              type="button"
              id={`tab-${id}`}
              aria-selected={selected}
              aria-controls={`panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "relative -mb-px flex shrink-0 items-center gap-2.5 border-b-2 pb-3.5 pt-2 text-[1rem] font-semibold transition-colors",
                selected ? "border-obsidian text-obsidian" : "border-transparent text-stone hover:text-obsidian",
              )}
            >
              {TAB_LABELS[id]}
              <span
                className={cn(
                  "num rounded-full px-2 py-0.5 text-[0.75rem] font-semibold leading-none",
                  badge.attention ? "bg-champagne-pale text-champagne-deep" : "bg-bone text-stone",
                )}
              >
                {badge.text}
              </span>
            </button>
          );
        })}
      </div>

      {/* All three panels stay mounted so filters and scroll position survive a tab change. */}
      <div className="mt-8">
        <div role="tabpanel" id="panel-inventory" aria-labelledby="tab-inventory" hidden={tab !== "inventory"}>
          <InventoryManager />
        </div>
        <div role="tabpanel" id="panel-orders" aria-labelledby="tab-orders" hidden={tab !== "orders"}>
          <OrderBoard />
        </div>
        <div role="tabpanel" id="panel-appointments" aria-labelledby="tab-appointments" hidden={tab !== "appointments"}>
          <AppointmentQueue />
        </div>
      </div>
    </>
  );
}

function ResetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Reset demo data" side="center" panelClassName="max-w-md">
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-serif text-[1.75rem] leading-tight text-obsidian">Reset the demo data?</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 flex size-10 shrink-0 items-center justify-center text-ink hover:text-champagne-deep"
          >
            <IconClose size={22} />
          </button>
        </div>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink">
          Edited prices and statuses, SKUs you added, bookings made on the storefront and changes to the bridal orders all
          go back to the sample set. Your shortlist is not touched.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-line btn-sm" onClick={onClose}>
            Keep my changes
          </button>
          <button
            type="button"
            className="btn btn-ink btn-sm"
            onClick={() => {
              resetInventory();
              resetBookings();
              resetOrders();
              onClose();
            }}
          >
            Reset demo data
          </button>
        </div>
      </div>
    </Sheet>
  );
}
