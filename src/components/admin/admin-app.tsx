"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Appointments } from "@/components/admin/appointments";
import { Collections } from "@/components/admin/collections";
import { AdminProvider, useAdmin, useApi, useResource, type Me } from "@/components/admin/ctx";
import { Gold } from "@/components/admin/gold";
import { Inventory } from "@/components/admin/inventory";
import { Kpis } from "@/components/admin/kpis";
import { Lookbooks } from "@/components/admin/lookbooks";
import { Orders } from "@/components/admin/orders";
import { Team } from "@/components/admin/team";
import type { AdminProduct, Data } from "@/components/admin/types";
import { ErrorNote, Loading, Tag } from "@/components/admin/ui";
import { Wordmark } from "@/components/site/wordmark";
import { cn } from "@/lib/format";
import type { Booking, KarigarOrder } from "@/lib/types";

const TABS = [
  ["inventory", "Inventory"],
  ["appointments", "Appointments"],
  ["orders", "Orders"],
  ["gold", "Gold rates"],
  ["lookbooks", "Lookbooks"],
  ["collections", "Collections"],
  ["team", "Security"],
] as const;
type Tab = (typeof TABS)[number][0];

export function AdminApp({ me, csrf, demo }: { me: Me; csrf: string; demo: boolean }) {
  return (
    <AdminProvider me={me} csrf={csrf} demo={demo}>
      <Shell />
    </AdminProvider>
  );
}

function Shell() {
  const { me, demo, isDirector } = useAdmin();
  const api = useApi();
  const [tab, setTab] = useState<Tab>("inventory");
  const products = useResource<{ products: AdminProduct[] }>("/api/admin/products");
  const bookings = useResource<{ bookings: Booking[] }>("/api/admin/bookings");
  const orders = useResource<{ orders: KarigarOrder[] }>("/api/admin/orders");

  const data: Data | null =
    products.data && bookings.data && orders.data
      ? {
          products: products.data.products,
          bookings: bookings.data.bookings,
          orders: orders.data.orders,
          reload: { products: products.reload, bookings: bookings.reload, orders: orders.reload },
        }
      : null;

  const signOut = useCallback(
    async (all: boolean) => {
      try {
        await api.post(all ? "/api/auth/logout-all" : "/api/auth/logout");
      } finally {
        window.location.href = "/admin/login";
      }
    },
    [api],
  );

  const failed = products.error || bookings.error || orders.error;

  return (
    <div className="min-h-dvh bg-ivory">
      <header className="on-dark bg-obsidian text-ivory">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link href="/" aria-label="Kulthiaa Jewel storefront" className="flex shrink-0 items-center">
            <Wordmark className="max-h-10 w-36 text-ivory" />
          </Link>
          <div className="flex items-center gap-5">
            <p className="hidden text-right sm:block">
              <span className="block text-[0.875rem] text-ivory/90">{me.displayName}</span>
              <span className="label block !text-[0.5rem] text-champagne">{isDirector ? "Director" : "Salon staff"}</span>
            </p>
            <button className="label !text-[0.5625rem] text-ivory/80 hover:text-champagne" onClick={() => void signOut(false)}>Sign out</button>
            <button className="label hidden !text-[0.5625rem] text-ivory/50 hover:text-champagne md:block" onClick={() => void signOut(true)}>Sign out all devices</button>
          </div>
        </div>
      </header>

      {demo ? (
        <div className="border-b border-obsidian/10 bg-alabaster">
          <p className="wrap py-2.5 text-[0.8125rem] text-stone">
            <Tag tone="gold">Demo preview</Tag> <span className="ml-2">Demonstration records are held in server memory. It resets when the server restarts. Production uses PostgreSQL and encrypted cloud storage.</span>
          </p>
        </div>
      ) : null}

      <main id="main" className="wrap pb-28 pt-10">
        <h1 className="display text-[clamp(2.4rem,4.4vw,3.6rem)] text-obsidian">Showroom vault</h1>
        {data ? <Kpis data={data} /> : null}

        <nav className="mt-10 border-b border-obsidian/10" aria-label="Vault sections">
          <ul className="no-scrollbar -mb-px flex gap-7 overflow-x-auto">
            {TABS.map(([k, label]) => (
              <li key={k} className="shrink-0">
                <button
                  onClick={() => setTab(k)}
                  aria-current={tab === k ? "page" : undefined}
                  className={cn("label border-b px-0.5 pb-4 pt-2 !text-[0.625rem] transition-colors duration-300", tab === k ? "border-champagne-deep text-obsidian" : "border-transparent text-stone hover:text-obsidian")}
                >
                  {label}
                </button>
              </li>
            ))}
            {isDirector ? (
              <li className="shrink-0">
                <Link href="/admin/audit" className="label inline-block border-b border-transparent px-0.5 pb-4 pt-2 !text-[0.625rem] text-stone hover:text-obsidian">Audit log</Link>
              </li>
            ) : null}
          </ul>
        </nav>

        <div className="mt-10">
          {failed ? <ErrorNote>{failed}</ErrorNote> : null}
          {!data && !failed ? <Loading label="Opening the vault" /> : null}
          {data && tab === "inventory" ? <Inventory data={data} /> : null}
          {data && tab === "appointments" ? <Appointments data={data} /> : null}
          {data && tab === "orders" ? <Orders data={data} /> : null}
          {data && tab === "gold" ? <Gold data={data} /> : null}
          {data && tab === "lookbooks" ? <Lookbooks data={data} /> : null}
          {tab === "collections" ? <Collections /> : null}
          {tab === "team" ? <Team /> : null}
        </div>
      </main>
    </div>
  );
}
