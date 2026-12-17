"use client";

import { useMemo, useState, type FormEvent } from "react";
import { StatusDot } from "@/components/admin/status";
import { Field } from "@/components/admin/ui";
import { IconClose } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { COLLECTIONS } from "@/lib/collections";
import { formatINR, parseINR, slugify } from "@/lib/format";
import {
  addCustomProduct,
  clearPriceOverride,
  effectivePrice,
  patchRecord,
  removeCustomProduct,
  resolveRecord,
  updateCustomProduct,
  useAllProducts,
  useInventory,
} from "@/lib/inventory";
import { CATEGORY_ORDER, orderCategories } from "@/lib/products";
import { INVENTORY_STATUSES, type CollectionSlug, type InventoryStatus } from "@/lib/types";

interface EditorProps {
  open: boolean;
  onClose: () => void;
  /** The SKU to edit, or null to add a new one. */
  sku: string | null;
}

export function InventoryEditor({ open, onClose, sku }: EditorProps) {
  return (
    <Sheet open={open} onClose={onClose} label={sku ? `Edit ${sku}` : "Add a SKU"} panelClassName="max-w-lg">
      <EditorForm key={sku ?? "new"} sku={sku} onClose={onClose} />
    </Sheet>
  );
}

interface FormState {
  sku: string;
  name: string;
  collection: CollectionSlug;
  category: string;
  price: string;
  status: InventoryStatus;
  gold: string;
  diamond: string;
  igi: string;
  notes: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

function optionalNumber(raw: string): number | null | "invalid" {
  const t = raw.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : "invalid";
}

function EditorForm({ sku, onClose }: { sku: string | null; onClose: () => void }) {
  const all = useAllProducts();
  const inv = useInventory();
  const product = sku ? all.find((p) => p.sku === sku) : undefined;
  const isNew = !product;
  const isCustom = Boolean(product?.custom);
  const categories = useMemo(() => orderCategories([...CATEGORY_ORDER, ...all.map((p) => p.category)]), [all]);

  const [form, setForm] = useState<FormState>(() => {
    const rec = product ? resolveRecord(product, inv) : null;
    return {
      sku: product?.sku ?? "",
      name: product?.name ?? "",
      collection: product?.collection ?? "diamond",
      category: product?.category ?? "Necklace",
      price: product ? String(effectivePrice(product, inv)) : "",
      status: rec?.status ?? "In Vault",
      gold: rec?.goldWeightG != null ? String(rec.goldWeightG) : "",
      diamond: rec?.diamondCt != null ? String(rec.diamondCt) : "",
      igi: rec?.igiCertNo ?? "",
      notes: rec?.notes ?? "",
    };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const catalogPrice = product && !isCustom ? product.price : null;
  const hasOverride = catalogPrice !== null && inv.records[product!.sku]?.priceOverride !== undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};

    const skuValue = form.sku.trim().toUpperCase();
    if (isNew) {
      if (!/^[A-Z0-9][A-Z0-9-]{1,15}$/.test(skuValue)) next.sku = "Use 2 to 16 letters, numbers or hyphens, for example N-2900.";
      else if (all.some((p) => p.sku.toUpperCase() === skuValue)) next.sku = "A piece with this SKU already exists.";
    }
    if ((isNew || isCustom) && !form.name.trim()) next.name = "Give the piece a name.";

    const price = Math.round(parseINR(form.price));
    if (!Number.isFinite(price) || price <= 0) next.price = "Enter the price in rupees, for example 1259440.";

    const gold = optionalNumber(form.gold);
    const diamond = optionalNumber(form.diamond);
    if (gold === "invalid") next.gold = "Enter grams as a number, or leave empty.";
    if (diamond === "invalid") next.diamond = "Enter carats as a number, or leave empty.";

    setErrors(next);
    if (Object.keys(next).length) {
      const first = Object.keys(next)[0];
      document.getElementById(`f-${first}`)?.focus();
      return;
    }

    const specs = {
      status: form.status,
      goldWeightG: gold as number | null,
      diamondCt: diamond as number | null,
      igiCertNo: form.igi.trim(),
      notes: form.notes.trim(),
    };

    if (isNew) {
      addCustomProduct(
        {
          sku: skuValue,
          slug: slugify(skuValue),
          name: form.name.trim(),
          category: form.category,
          collection: form.collection,
          price,
          images: [],
          custom: true,
        },
        specs,
      );
    } else if (product && isCustom) {
      updateCustomProduct(product.sku, {
        name: form.name.trim(),
        category: form.category,
        collection: form.collection,
        price,
      });
      patchRecord(product.sku, specs);
    } else if (product) {
      patchRecord(product.sku, specs);
      if (price === product.price) clearPriceOverride(product.sku);
      else patchRecord(product.sku, { priceOverride: price });
    }
    onClose();
  }

  const title = isNew ? "Add a SKU" : `Edit ${product!.sku}`;

  return (
    <form onSubmit={submit} noValidate className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-linen px-6 py-5">
        <div>
          <h2 className="font-serif text-[1.75rem] leading-tight text-obsidian">{title}</h2>
          <p className="mt-1 text-[0.875rem] text-stone">
            {isNew
              ? "Added pieces can be attached to private viewings. They do not get a public product page in this demo."
              : product!.name}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 flex size-10 shrink-0 items-center justify-center text-ink hover:text-champagne-deep"
        >
          <IconClose size={22} />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
        {isNew ? (
          <div className="grid gap-5 sm:grid-cols-[9rem_1fr]">
            <Field label="SKU" htmlFor="f-sku" error={errors.sku}>
              <input
                id="f-sku"
                className="field-boxed uppercase"
                value={form.sku}
                onChange={(e) => set("sku", e.target.value)}
                placeholder="N-2900"
                autoComplete="off"
                aria-invalid={Boolean(errors.sku)}
              />
            </Field>
            <Field label="Name" htmlFor="f-name" error={errors.name}>
              <input
                id="f-name"
                className="field-boxed"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Polki necklace"
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
              />
            </Field>
          </div>
        ) : isCustom ? (
          <Field label="Name" htmlFor="f-name" error={errors.name}>
            <input
              id="f-name"
              className="field-boxed"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              autoComplete="off"
              aria-invalid={Boolean(errors.name)}
            />
          </Field>
        ) : null}

        {isNew || isCustom ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Collection" htmlFor="f-collection">
              <select
                id="f-collection"
                className="field-boxed"
                value={form.collection}
                onChange={(e) => set("collection", e.target.value as CollectionSlug)}
              >
                {COLLECTIONS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Category" htmlFor="f-category">
              <select id="f-category" className="field-boxed" value={form.category} onChange={(e) => set("category", e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Status" htmlFor="f-status">
            <div className="relative">
              <StatusDot status={form.status} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                id="f-status"
                className="field-boxed pl-8"
                value={form.status}
                onChange={(e) => set("status", e.target.value as InventoryStatus)}
              >
                {INVENTORY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <Field
            label="Price in rupees"
            htmlFor="f-price"
            error={errors.price}
            hint={
              catalogPrice !== null ? (
                <>
                  Catalogue price {formatINR(catalogPrice)}.{" "}
                  {hasOverride ? (
                    <button type="button" className="link-quiet font-semibold text-champagne-deep" onClick={() => set("price", String(catalogPrice))}>
                      Use the catalogue price
                    </button>
                  ) : (
                    "An edit shows on the storefront in this browser."
                  )}
                </>
              ) : undefined
            }
          >
            <input
              id="f-price"
              className="field-boxed"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => set("price", e.target.value)}
              placeholder="1259440"
              aria-invalid={Boolean(errors.price)}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Gold weight in grams" htmlFor="f-gold" error={errors.gold}>
            <input
              id="f-gold"
              className="field-boxed"
              inputMode="decimal"
              value={form.gold}
              onChange={(e) => set("gold", e.target.value)}
              placeholder="42.6"
              aria-invalid={Boolean(errors.gold)}
            />
          </Field>
          <Field label="Diamond weight in carats" htmlFor="f-diamond" error={errors.diamond}>
            <input
              id="f-diamond"
              className="field-boxed"
              inputMode="decimal"
              value={form.diamond}
              onChange={(e) => set("diamond", e.target.value)}
              placeholder="3.45"
              aria-invalid={Boolean(errors.diamond)}
            />
          </Field>
        </div>

        <Field
          label="IGI certificate number"
          htmlFor="f-igi"
          hint="Numbers marked IGI-SAMPLE are placeholders. Replace them with the number on the report."
        >
          <input
            id="f-igi"
            className="field-boxed"
            value={form.igi}
            onChange={(e) => set("igi", e.target.value)}
            placeholder="Leave empty for pieces without diamonds"
            autoComplete="off"
          />
        </Field>

        <Field label="Notes" htmlFor="f-notes">
          <textarea
            id="f-notes"
            rows={3}
            className="field-boxed resize-y"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Anything the team should know about this piece"
          />
        </Field>

        {isCustom ? (
          <div className="border-t border-linen pt-5">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-[0.875rem] text-ink">Delete {product!.sku} from the inventory?</p>
                <button
                  type="button"
                  className="btn btn-sm border-oxblood bg-oxblood text-ivory hover:bg-[#561d23]"
                  onClick={() => {
                    removeCustomProduct(product!.sku);
                    onClose();
                  }}
                >
                  Delete SKU
                </button>
                <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </button>
              </div>
            ) : (
              <button type="button" className="text-[0.875rem] font-semibold text-oxblood underline underline-offset-4" onClick={() => setConfirmDelete(true)}>
                Delete this SKU
              </button>
            )}
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-linen bg-ivory px-6 py-4">
        <button type="button" className="btn btn-line btn-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-ink btn-sm">
          {isNew ? "Add to inventory" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
