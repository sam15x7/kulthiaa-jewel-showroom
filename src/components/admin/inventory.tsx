"use client";

import { useMemo, useState } from "react";
import { useAdmin, useApi } from "@/components/admin/ctx";
import { InventoryEditor } from "@/components/admin/inventory-editor";
import type { AdminProduct, Data } from "@/components/admin/types";
import { EmptyState, PanelHeader, Tag, Thumb, td, th } from "@/components/admin/ui";
import { COLLECTION_BY_SLUG } from "@/lib/collections";
import { cn, formatINR, pluralise } from "@/lib/format";
import { INVENTORY_STATUSES, type InventoryStatus } from "@/lib/types";

export function Inventory({ data }: { data: Data }) {
  const { isDirector, toast } = useAdmin();
  const api = useApi();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | InventoryStatus>("all");
  const [view, setView] = useState<"live" | "hidden" | "archived" | "all">("live");
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.products.filter((p) => {
      if (view === "live" && !(p.published && !p.archived)) return false;
      if (view === "hidden" && !(!p.published && !p.archived)) return false;
      if (view === "archived" && !p.archived) return false;
      if (status !== "all" && p.status !== status) return false;
      return !needle || `${p.sku} ${p.name} ${p.category}`.toLowerCase().includes(needle);
    });
  }, [data.products, q, status, view]);

  async function setStatusFor(p: AdminProduct, next: InventoryStatus) {
    try {
      await api.patch(`/api/admin/products/${p.id}/status`, { status: next });
      await data.reload.products();
      toast(`${p.sku} is now ${next}.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "The status could not be changed.");
    }
  }

  return (
    <section aria-labelledby="inv-h">
      <PanelHeader
        title="Inventory"
        description="Every piece in the vault. Changes to a live piece reach the storefront within moments."
        actions={
          isDirector ? (
            <button type="button" className="btn btn-ink btn-sm" onClick={() => setEditing("new")}>
              Add a creation
            </button>
          ) : null
        }
      />

      <div className="mt-8 flex flex-wrap items-end gap-4">
        <div className="min-w-56 flex-1">
          <label htmlFor="inv-q" className="field-label mb-1.5 block">
            Search
          </label>
          <input id="inv-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="SKU, name or category" className="field-boxed" />
        </div>
        <div>
          <label htmlFor="inv-s" className="field-label mb-1.5 block">
            Status
          </label>
          <select id="inv-s" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="field-boxed min-w-44">
            <option value="all">Every status</option>
            {INVENTORY_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="inv-v" className="field-label mb-1.5 block">
            Show
          </label>
          <select id="inv-v" value={view} onChange={(e) => setView(e.target.value as typeof view)} className="field-boxed min-w-40">
            <option value="live">Live on the site</option>
            <option value="hidden">Hidden</option>
            <option value="archived">Archived</option>
            <option value="all">Everything</option>
          </select>
        </div>
        <p className="pb-2 text-[0.875rem] text-stone" aria-live="polite">
          {pluralise(rows.length, "piece")}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nothing matches">Change the filters, or add a creation to the vault.</EmptyState>
        </div>
      ) : (
        <div className="relative mt-6 overflow-x-auto border border-obsidian/10 bg-alabaster">
          <table className="w-full min-w-[56rem] border-collapse">
            <thead>
              <tr>
                <th className={th} scope="col">
                  Piece
                </th>
                <th className={th} scope="col">
                  Collection
                </th>
                <th className={cn(th, "text-right")} scope="col">
                  Price
                </th>
                <th className={th} scope="col">
                  Metal and stone
                </th>
                <th className={th} scope="col">
                  Status
                </th>
                <th className={th} scope="col">
                  Site
                </th>
                <th className={th} scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="transition-colors duration-200 hover:bg-ivory">
                  <td className={td}>
                    <div className="flex items-center gap-4">
                      <Thumb src={p.images[0]?.src} sku={p.sku} />
                      <div className="min-w-0">
                        <p className="label !text-[0.5625rem] text-stone">{p.sku}</p>
                        <p className="truncate font-serif text-[1.15rem] font-light text-obsidian">{p.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className={cn(td, "text-stone")}>{COLLECTION_BY_SLUG.get(p.collection as never)?.short ?? p.collection}</td>
                  <td className={cn(td, "text-right")}>
                    <span className="price text-[1.2rem]">{formatINR(p.price)}</span>
                  </td>
                  <td className={cn(td, "num text-[0.875rem] text-stone")}>
                    {[p.specs?.goldPurity, p.specs?.goldWeightG !== undefined ? `${p.specs.goldWeightG} g` : null, p.specs?.diamondCt !== undefined ? `${p.specs.diamondCt} ct` : null].filter(Boolean).join(", ") || "None listed"}
                  </td>
                  <td className={td}>
                    <label className="sr-only" htmlFor={`st-${p.id}`}>
                      Status of {p.sku}
                    </label>
                    <select id={`st-${p.id}`} value={p.status} onChange={(e) => void setStatusFor(p, e.target.value as InventoryStatus)} className="field-boxed min-w-44 !py-1.5 text-[0.875rem]">
                      {INVENTORY_STATUSES.map((s) => (
                        <option key={s} disabled={s === "Sold" && !isDirector && p.status !== "Sold"}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className={td}>{p.archived ? <Tag>Archived</Tag> : p.published ? <Tag tone="gold">Live</Tag> : <Tag>Hidden</Tag>}</td>
                  <td className={cn(td, "text-right")}>
                    <button type="button" className="label link-edit !text-[0.625rem] text-obsidian" onClick={() => setEditing(p)}>
                      {isDirector ? "Edit" : "Notes"}
                      <span className="arrow" aria-hidden="true">
                        →
                      </span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing ? (
        <InventoryEditor
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onChanged={() => data.reload.products()}
        />
      ) : null}
    </section>
  );
}
