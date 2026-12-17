"use client";

import { useMemo, useState } from "react";
import { IconFilter } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { Sheet } from "@/components/sheet";
import { COLLECTIONS } from "@/lib/collections";
import { cn, pluralise } from "@/lib/format";
import { useEffectiveProducts } from "@/lib/inventory";
import { PRICE_BANDS, inBand, inCollection, orderCategories } from "@/lib/products";
import type { CollectionSlug, Product } from "@/lib/types";

type SortKey = "price-desc" | "price-asc" | "sku";

interface Props {
  products: Product[];
  initialCollection?: CollectionSlug;
  /** On a collection page the collection filter is fixed, so it is hidden. */
  lockCollection?: boolean;
}

function sortProducts(list: Product[], sort: SortKey): Product[] {
  const copy = [...list];
  if (sort === "price-desc") copy.sort((a, b) => b.price - a.price || a.sku.localeCompare(b.sku));
  if (sort === "price-asc") copy.sort((a, b) => a.price - b.price || a.sku.localeCompare(b.sku));
  if (sort === "sku") copy.sort((a, b) => a.sku.localeCompare(b.sku, undefined, { numeric: true }));
  return copy;
}

export function CatalogExplorer({ products, initialCollection, lockCollection }: Props) {
  const effective = useEffectiveProducts(products);
  const [collection, setCollection] = useState<CollectionSlug | "all">(initialCollection ?? "all");
  const [category, setCategory] = useState<string>("all");
  const [bandId, setBandId] = useState<string>("any");
  const [sort, setSort] = useState<SortKey>("price-desc");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const band = PRICE_BANDS.find((b) => b.id === bandId) ?? PRICE_BANDS[0];
  const categories = useMemo(() => orderCategories(products.map((p) => p.category)), [products]);

  const test = (p: Product, skip?: "collection" | "category" | "band") =>
    (skip === "collection" || lockCollection || collection === "all" || inCollection(p, collection)) &&
    (skip === "category" || category === "all" || p.category === category) &&
    (skip === "band" || inBand(p.price, band));

  const filtered = useMemo(
    () => sortProducts(effective.filter((p) => test(p)), sort),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effective, collection, category, bandId, sort, lockCollection],
  );

  const collectionCount = (slug: CollectionSlug) => effective.filter((p) => test(p, "collection") && inCollection(p, slug)).length;
  const categoryCount = (c: string) => effective.filter((p) => test(p, "category") && p.category === c).length;
  const bandCount = (b: (typeof PRICE_BANDS)[number]) => effective.filter((p) => test(p, "band") && inBand(p.price, b)).length;

  const activeFilters = (!lockCollection && collection !== "all" ? 1 : 0) + (category !== "all" ? 1 : 0) + (bandId !== "any" ? 1 : 0);

  function clearAll() {
    if (!lockCollection) setCollection("all");
    setCategory("all");
    setBandId("any");
  }

  const filterPanel = (
    <div className="space-y-10">
      {lockCollection ? null : (
        <FilterGroup title="Collection">
          <RadioRow name="collection" value="all" checked={collection === "all"} onChange={() => setCollection("all")} label="All collections" count={effective.filter((p) => test(p, "collection")).length} />
          {COLLECTIONS.map((c) => (
            <RadioRow
              key={c.slug}
              name="collection"
              value={c.slug}
              checked={collection === c.slug}
              onChange={() => setCollection(c.slug)}
              label={c.name}
              count={collectionCount(c.slug)}
            />
          ))}
        </FilterGroup>
      )}

      <FilterGroup title="Category">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={category === "all"} onClick={() => setCategory("all")}>
            All
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className="chip"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              disabled={categoryCount(c) === 0 && category !== c}
            >
              {c}
              <span className="num text-[0.75rem] opacity-60">{categoryCount(c)}</span>
            </button>
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="Price">
        {PRICE_BANDS.map((b) => (
          <RadioRow
            key={b.id}
            name="price"
            value={b.id}
            checked={bandId === b.id}
            onChange={() => setBandId(b.id)}
            label={b.label}
            count={b.id === "any" ? effective.filter((p) => test(p, "band")).length : bandCount(b)}
          />
        ))}
      </FilterGroup>

      {activeFilters ? (
        <button type="button" onClick={clearAll} className="link-quiet text-[0.875rem] font-semibold text-obsidian">
          Clear all filters
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="wrap grid gap-x-14 pb-28 lg:grid-cols-[15.5rem_1fr]">
      <aside className="hidden lg:block">
        <div className="sticky top-28" aria-label="Filters">
          {filterPanel}
        </div>
      </aside>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-linen pb-5">
          <p className="text-[0.9375rem] text-stone" aria-live="polite">
            {pluralise(filtered.length, "piece")}
          </p>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setFiltersOpen(true)} className="btn btn-line btn-sm lg:hidden">
              <IconFilter size={18} /> Filters{activeFilters ? ` (${activeFilters})` : ""}
            </button>
            <label className="flex items-center gap-3 text-[0.875rem] text-stone">
              <span className="hidden sm:inline">Sort</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="field-boxed w-auto min-w-44"
                aria-label="Sort pieces"
              >
                <option value="price-desc">Price, high to low</option>
                <option value="price-asc">Price, low to high</option>
                <option value="sku">SKU</option>
              </select>
            </label>
          </div>
        </div>

        {filtered.length ? (
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 sm:grid-cols-3 sm:gap-x-6">
            {filtered.map((p, i) => (
              <ProductCard
                key={p.sku}
                product={p}
                preload={i < 3}
                sizes="(min-width: 1024px) 24vw, (min-width: 640px) 31vw, 46vw"
              />
            ))}
          </div>
        ) : (
          <div className="mt-16 max-w-md">
            <p className="font-serif text-[1.9rem] leading-tight text-obsidian">No pieces match these filters.</p>
            <p className="mt-3 text-stone">Try a wider price range or another category, or ask us what is in the vault.</p>
            <button type="button" onClick={clearAll} className="btn btn-line mt-6">
              Clear all filters
            </button>
          </div>
        )}
      </div>

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} label="Filters" panelClassName="max-w-[26rem]">
        <div className="flex h-full flex-col">
          <header className="border-b border-linen px-6 py-5">
            <p className="font-serif text-[1.5rem] text-obsidian">Filters</p>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8">{filterPanel}</div>
          <footer className="border-t border-linen px-6 py-4">
            <button type="button" onClick={() => setFiltersOpen(false)} className="btn btn-ink w-full">
              Show {pluralise(filtered.length, "piece")}
            </button>
          </footer>
        </div>
      </Sheet>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="font-serif text-[1.35rem] leading-none text-obsidian">{title}</legend>
      <div className="mt-4">{children}</div>
    </fieldset>
  );
}

function RadioRow({
  name,
  value,
  checked,
  onChange,
  label,
  count,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  count: number;
}) {
  return (
    <label className="group flex cursor-pointer items-center justify-between gap-3 py-2">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={cn(
          "relative pl-4 text-[0.9375rem] transition-colors before:absolute before:left-0 before:top-1/2 before:h-px before:w-2 before:-translate-y-1/2 before:bg-champagne before:opacity-0 before:transition-opacity peer-focus-visible:underline",
          checked ? "font-semibold text-obsidian before:opacity-100" : "text-stone group-hover:text-obsidian",
        )}
      >
        {label}
      </span>
      <span className="num text-[0.8125rem] text-stone/80">{count}</span>
    </label>
  );
}
