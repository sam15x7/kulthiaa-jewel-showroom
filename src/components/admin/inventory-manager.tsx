"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { InventoryEditor } from "@/components/admin/inventory-editor";
import { STATUS_META, StatusBar, StatusDot, StatusSelect } from "@/components/admin/status";
import { EmptyState, IconButton, PanelHeader, Tag } from "@/components/admin/ui";
import { IconEdit, IconExternal, IconGem, IconPlus, IconSearch } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { COLLECTIONS, COLLECTION_BY_SLUG } from "@/lib/collections";
import { cn, formatINR, pluralise } from "@/lib/format";
import { effectivePrice, resolveRecord, setStatus, useAllProducts, useInventory } from "@/lib/inventory";
import { inCollection } from "@/lib/products";
import {
  INVENTORY_STATUSES,
  type CollectionSlug,
  type InventoryRecord,
  type InventoryStatus,
  type Product,
} from "@/lib/types";

interface Row {
  product: Product;
  record: InventoryRecord;
  price: number;
  edited: boolean;
}

type SortKey = "price" | "sku" | "updated";

function Thumb({ product }: { product: Product }) {
  const img = product.images[0];
  return (
    <span className="relative block h-14 w-11 shrink-0 overflow-hidden bg-bone">
      {img ? (
        <ProductImage product={product} sizes="44px" quality={60} />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-champagne-deep">
          <IconGem size={18} strokeWidth={1.1} />
        </span>
      )}
    </span>
  );
}

const grams = (n: number | null) => (n === null ? "No gold weight" : `${n} g`);
const carats = (n: number | null) => (n === null ? "None" : `${n} ct`);

export function InventoryManager() {
  const products = useAllProducts();
  const inv = useInventory();

  const [query, setQuery] = useState("");
  const [status, setStatusFilter] = useState<InventoryStatus | "all">("all");
  const [collection, setCollection] = useState<CollectionSlug | "all">("all");
  const [sort, setSort] = useState<SortKey>("price");
  const [editing, setEditing] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const rows = useMemo<Row[]>(
    () =>
      products.map((product) => {
        const record = resolveRecord(product, inv);
        const price = effectivePrice(product, inv);
        return { product, record, price, edited: price !== product.price };
      }),
    [products, inv],
  );

  /** Everything except the status filter, so the chips can show how many pieces each status holds right now. */
  const scoped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ product, record }) => {
      if (collection !== "all" && !inCollection(product, collection)) return false;
      if (!q) return true;
      return [product.sku, product.name, product.category, record.igiCertNo].some((v) => v.toLowerCase().includes(q));
    });
  }, [rows, query, collection]);

  const counts = useMemo(() => {
    const c: Record<InventoryStatus, number> = { "In Vault": 0, "On Display": 0, "Reserved for Viewing": 0, Sold: 0 };
    for (const r of scoped) c[r.record.status] += 1;
    return c;
  }, [scoped]);

  const visible = useMemo(() => {
    const list = status === "all" ? scoped : scoped.filter((r) => r.record.status === status);
    const sorted = [...list];
    if (sort === "price") sorted.sort((a, b) => b.price - a.price || a.product.sku.localeCompare(b.product.sku));
    else if (sort === "sku") sorted.sort((a, b) => a.product.sku.localeCompare(b.product.sku, undefined, { numeric: true }));
    else sorted.sort((a, b) => (b.record.updatedAt ?? "").localeCompare(a.record.updatedAt ?? "") || b.price - a.price);
    return sorted;
  }, [scoped, status, sort]);

  function openEditor(sku: string | null) {
    setEditing(sku);
    setEditorOpen(true);
  }

  const filtering = query !== "" || status !== "all" || collection !== "all";

  return (
    <div>
      <PanelHeader
        title="Inventory"
        description="Every SKU with its status, weights and certificate. Change a status in one click; open a row to edit the rest."
        actions={
          <button type="button" className="btn btn-ink btn-sm" onClick={() => openEditor(null)}>
            <IconPlus size={16} />
            Add SKU
          </button>
        }
      />

      <div className="mt-6">
        <StatusBar counts={counts} />
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          <button type="button" className="chip" aria-pressed={status === "all"} onClick={() => setStatusFilter("all")}>
            All
            <span className="num text-[0.8125rem] opacity-70">{scoped.length}</span>
          </button>
          {INVENTORY_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className="chip"
              aria-pressed={status === s}
              onClick={() => setStatusFilter(status === s ? "all" : s)}
              title={STATUS_META[s].hint}
            >
              <StatusDot status={s} />
              {s}
              <span className="num text-[0.8125rem] opacity-70">{counts[s]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_11rem]">
        <label className="relative block">
          <span className="sr-only">Search by SKU, name or certificate number</span>
          <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKU, name or certificate"
            className="field-boxed h-11 pl-10"
          />
        </label>
        <label className="block">
          <span className="sr-only">Collection</span>
          <select
            value={collection}
            onChange={(e) => setCollection(e.target.value as CollectionSlug | "all")}
            className="field-boxed h-11"
          >
            <option value="all">All collections</option>
            {COLLECTIONS.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="field-boxed h-11">
            <option value="price">Price, high to low</option>
            <option value="sku">SKU</option>
            <option value="updated">Recently changed</option>
          </select>
        </label>
      </div>

      <p className="mt-5 text-[0.875rem] text-stone" aria-live="polite">
        {pluralise(visible.length, "piece")}
        {filtering ? " match these filters" : ""}
      </p>

      {visible.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="No pieces match"
            action={
              <button
                type="button"
                className="btn btn-line btn-sm"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("all");
                  setCollection("all");
                }}
              >
                Clear filters
              </button>
            }
          >
            Try a different SKU, or clear the filters to see the whole inventory.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto border border-linen bg-white">
          <table className="w-full border-collapse text-left text-[0.875rem] max-lg:block">
            <thead className="max-lg:sr-only">
              <tr className="border-b border-linen text-[0.8125rem] text-stone">
                <th scope="col" className="py-3 pl-5 pr-3 font-semibold">
                  Piece
                </th>
                <th scope="col" className="px-3 font-semibold">
                  Collection
                </th>
                <th scope="col" className="px-3 text-right font-semibold">
                  Price
                </th>
                <th scope="col" className="px-3 text-right font-semibold lg:max-xl:hidden">
                  Gold
                </th>
                <th scope="col" className="px-3 text-right font-semibold lg:max-xl:hidden">
                  Diamond
                </th>
                <th scope="col" className="px-3 font-semibold">
                  IGI certificate
                </th>
                <th scope="col" className="px-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="py-3 pl-3 pr-5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="max-lg:block">
              {visible.map(({ product, record, price, edited }) => (
                <tr
                  key={product.sku}
                  className={cn(
                    "border-b border-linen/70 align-middle last:border-b-0 hover:bg-bone/40",
                    "max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-4 max-lg:gap-y-3 max-lg:p-4",
                    record.status === "Sold" && "text-stone",
                  )}
                >
                  <td className="py-3 pl-5 pr-3 max-lg:col-span-2 max-lg:p-0">
                    <div className="flex items-center gap-3">
                      <Thumb product={product} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-obsidian">{product.name}</p>
                        <p className="num mt-0.5 flex items-center gap-2 text-[0.8125rem] text-stone">
                          {product.sku}
                          {product.custom ? <Tag>Added here</Tag> : null}
                          {!product.custom ? (
                            <Link
                              href={`/piece/${product.slug}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-champagne-deep hover:underline"
                              aria-label={`View ${product.sku} on the storefront`}
                            >
                              <IconExternal size={13} />
                              <span className="max-sm:sr-only">View</span>
                            </Link>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </td>
                  <Cell label="Collection" className="whitespace-nowrap">
                    {COLLECTION_BY_SLUG.get(product.collection)?.short ?? product.collection}
                  </Cell>
                  <Cell label="Price" className="num whitespace-nowrap font-semibold text-obsidian lg:text-right">
                    {formatINR(price)}
                    {edited ? <span className="ml-1.5 align-middle"><Tag tone="gold">Edited</Tag></span> : null}
                  </Cell>
                  <Cell label="Gold" className="num whitespace-nowrap lg:text-right lg:max-xl:hidden">
                    {grams(record.goldWeightG)}
                  </Cell>
                  <Cell label="Diamond" className="num whitespace-nowrap lg:text-right lg:max-xl:hidden">
                    {carats(record.diamondCt)}
                  </Cell>
                  <Cell label="IGI certificate" className="num whitespace-nowrap text-[0.8125rem]">
                    {record.igiCertNo || <span className="text-stone">Not required</span>}
                  </Cell>
                  <Cell label="Status" className="max-lg:col-span-2">
                    <StatusSelect sku={product.sku} value={record.status} onChange={(next) => setStatus(product.sku, next)} />
                  </Cell>
                  <td className="py-3 pl-3 pr-5 text-right max-lg:col-span-2 max-lg:p-0 max-lg:text-left">
                    <IconButton label={`Edit ${product.sku}`} onClick={() => openEditor(product.sku)}>
                      <IconEdit size={17} />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 max-w-3xl text-[0.8125rem] leading-relaxed text-stone">
        Gold weights and diamond carats come from the official catalogue. IGI numbers and stock statuses are sample values until you enter the real ones.
        Price edits and the Reserved and Sold statuses show on the storefront in this browser.
      </p>

      <InventoryEditor open={editorOpen} onClose={() => setEditorOpen(false)} sku={editing} />
    </div>
  );
}

/** A table cell that carries its own label on narrow screens, where the row becomes a card. */
function Cell({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <td
      data-label={label}
      className={cn(
        "px-3 py-3 max-lg:p-0",
        "max-lg:before:mb-0.5 max-lg:before:block max-lg:before:text-[0.75rem] max-lg:before:font-semibold max-lg:before:text-stone max-lg:before:content-[attr(data-label)]",
        className,
      )}
    >
      {children}
    </td>
  );
}
