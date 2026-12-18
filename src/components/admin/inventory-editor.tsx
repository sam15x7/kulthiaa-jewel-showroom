"use client";

import Image from "next/image";
import { useRef, useState, type DragEvent } from "react";
import { ApiFail, useAdmin, useApi } from "@/components/admin/ctx";
import type { AdminProduct } from "@/components/admin/types";
import { Drawer, ErrorNote, Field, Tag } from "@/components/admin/ui";
import { COLLECTIONS } from "@/lib/collections";
import { cn, formatINR } from "@/lib/format";
import { INVENTORY_STATUSES, type InventoryStatus } from "@/lib/types";

const PURITIES = ["", "24K", "22K", "18K", "14K", "9K"] as const;
const MAX_IMAGES = 6;
const MAX_BYTES = 5 * 1024 * 1024;

interface FormState {
  sku: string;
  name: string;
  category: string;
  collection: string;
  price: string;
  description: string;
  goldPurity: string;
  goldWeightG: string;
  grossWeightG: string;
  diamondCt: string;
  bGold: string;
  bDiamond: string;
  bStone: string;
  bMaking: string;
  bSubtotal: string;
  bGst: string;
  bGstRate: string;
  igiCertNo: string;
  huid: string;
  status: InventoryStatus;
  published: boolean;
  notes: string;
}

const s = (n?: number) => (n === undefined || n === null ? "" : String(n));

function toForm(p: AdminProduct | null): FormState {
  const b = p?.specs?.breakup;
  return {
    sku: p?.sku ?? "",
    name: p?.name ?? "",
    category: p?.category ?? "Necklace",
    collection: p?.collection ?? "diamond",
    price: s(p?.price),
    description: p?.description ?? "",
    goldPurity: p?.specs?.goldPurity ?? "",
    goldWeightG: s(p?.specs?.goldWeightG),
    grossWeightG: s(p?.specs?.grossWeightG),
    diamondCt: s(p?.specs?.diamondCt),
    bGold: s(b?.gold),
    bDiamond: s(b?.diamond),
    bStone: s(b?.stone),
    bMaking: s(b?.making),
    bSubtotal: s(b?.subtotal),
    bGst: s(b?.gst),
    bGstRate: s(b?.gstRate),
    igiCertNo: p?.igiCertNo && !/^IGI-SAMPLE/i.test(p.igiCertNo) ? p.igiCertNo : "",
    huid: p?.huid ?? "",
    status: p?.status ?? "In Vault",
    published: p?.published ?? true,
    notes: p?.notes ?? "",
  };
}

const num = (v: string) => (v.trim() === "" ? undefined : Number(v.replace(/[, ]/g, "")));
const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v.replace(/[, ]/g, "")));

function toBody(f: FormState) {
  const breakup = {
    gold: num(f.bGold),
    diamond: num(f.bDiamond),
    stone: num(f.bStone),
    making: num(f.bMaking),
    subtotal: num(f.bSubtotal),
    gst: num(f.bGst),
    gstRate: num(f.bGstRate),
  };
  const hasBreakup = Object.values(breakup).some((v) => v !== undefined);
  return {
    sku: f.sku.trim(),
    name: f.name.trim(),
    category: f.category.trim(),
    collection: f.collection,
    price: num(f.price) ?? 0,
    description: f.description.trim(),
    ...(f.goldPurity ? { goldPurity: f.goldPurity } : {}),
    goldWeightG: numOrNull(f.goldWeightG),
    grossWeightG: numOrNull(f.grossWeightG),
    diamondCt: numOrNull(f.diamondCt),
    ...(hasBreakup ? { breakup: Object.fromEntries(Object.entries(breakup).filter(([, v]) => v !== undefined)) } : {}),
    igiCertNo: f.igiCertNo.trim(),
    huid: f.huid.trim(),
    status: f.status,
    published: f.published,
    notes: f.notes.trim(),
  };
}

export function InventoryEditor({ initial, onClose, onChanged }: { initial: AdminProduct | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const { isDirector } = useAdmin();
  return isDirector ? <DirectorEditor initial={initial} onClose={onClose} onChanged={onChanged} /> : <StaffNotes product={initial!} onClose={onClose} onChanged={onChanged} />;
}

/* ---------- Salon staff: status and internal notes only ---------- */

function StaffNotes({ product, onClose, onChanged }: { product: AdminProduct; onClose: () => void; onChanged: () => Promise<void> }) {
  const api = useApi();
  const { toast } = useAdmin();
  const [status, setStatus] = useState(product.status);
  const [notes, setNotes] = useState(product.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/api/admin/products/${product.id}/status`, { status, notes });
      await onChanged();
      toast("Saved.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title={product.name}
      eyebrow={product.sku}
      footer={
        <button type="button" className="btn btn-ink w-full" onClick={save} disabled={busy}>
          {busy ? "Saving" : "Save"}
        </button>
      }
    >
      <p className="text-[0.9375rem] text-stone">
        Prices, weights and photographs are managed by a Director. You can update where the piece is and leave a note for the team.
      </p>
      <p className="price mt-4 text-[1.6rem]">{formatINR(product.price)}</p>
      <div className="mt-6 space-y-5">
        <Field label="Status" htmlFor="sn-status">
          <select id="sn-status" className="field-boxed" value={status} onChange={(e) => setStatus(e.target.value as InventoryStatus)}>
            {INVENTORY_STATUSES.map((x) => (
              <option key={x} disabled={x === "Sold" && product.status !== "Sold"}>
                {x}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Internal notes" htmlFor="sn-notes" hint="Visible only inside the vault.">
          <textarea id="sn-notes" rows={5} className="field-boxed" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
        </Field>
        {error ? <ErrorNote>{error}</ErrorNote> : null}
      </div>
    </Drawer>
  );
}

/* ---------- Director: the full creation editor ---------- */

function DirectorEditor({ initial, onClose, onChanged }: { initial: AdminProduct | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const api = useApi();
  const { toast } = useAdmin();
  const [product, setProduct] = useState<AdminProduct | null>(initial);
  const [f, setF] = useState<FormState>(() => toForm(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<"archive" | "delete" | null>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const err = (path: string) => issues[path] ?? null;

  async function save() {
    setBusy(true);
    setError(null);
    setIssues({});
    try {
      const body = toBody(f);
      const res = product
        ? await api.patch<{ product: AdminProduct }>(`/api/admin/products/${product.id}`, body)
        : await api.post<{ product: AdminProduct }>("/api/admin/products", body);
      setProduct(res.product);
      await onChanged();
      toast(product ? `${res.product.sku} saved.` : `${res.product.sku} created. Add its photographs below.`);
    } catch (e) {
      if (e instanceof ApiFail) {
        setError(e.message);
        if (e.issues) setIssues(Object.fromEntries(e.issues.map((i) => [i.path, i.message])));
      } else setError("Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function archive(next: boolean) {
    if (!product) return;
    try {
      const res = await api.patch<{ product: AdminProduct }>(`/api/admin/products/${product.id}`, { archived: next });
      setProduct(res.product);
      await onChanged();
      toast(next ? "Archived. It is off the storefront." : "Restored to the vault.");
      setConfirm(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update.");
    }
  }

  async function remove() {
    if (!product) return;
    try {
      await api.del(`/api/admin/products/${product.id}`);
      await onChanged();
      toast(`${product.sku} deleted.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete.");
    }
  }

  const live = product && product.published && !product.archived;

  return (
    <Drawer
      open
      onClose={onClose}
      wide
      eyebrow={product ? product.sku : "New creation"}
      title={product ? product.name : "Add a creation"}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-4">
            {product ? (
              <>
                <button type="button" className="label link-edit !text-[0.625rem] text-obsidian" onClick={() => (product.archived ? void archive(false) : setConfirm("archive"))}>
                  {product.archived ? "Restore" : "Archive"}
                </button>
                <button type="button" className="label link-edit !text-[0.625rem] text-[#8a2f2f]" onClick={() => setConfirm("delete")}>
                  Delete
                </button>
              </>
            ) : null}
          </div>
          <div className="flex gap-3">
            {live ? (
              <a href={`/piece/${product.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm">
                View live page
              </a>
            ) : null}
            <button type="button" className="btn btn-ink btn-sm" onClick={save} disabled={busy}>
              {busy ? "Saving" : product ? "Save changes" : "Create piece"}
            </button>
          </div>
        </div>
      }
    >
      {confirm ? (
        <div role="alertdialog" aria-label="Confirm" className="mb-6 border border-champagne bg-ivory p-5">
          <p className="font-serif text-[1.35rem] font-light text-obsidian">{confirm === "archive" ? "Archive this piece?" : "Delete this piece for good?"}</p>
          <p className="mt-1 text-[0.9375rem] text-stone">
            {confirm === "archive" ? "It leaves the storefront and every lookbook but stays in the vault. You can restore it." : "Its photographs and certificate are erased. This is recorded in the audit log and cannot be undone."}
          </p>
          <div className="mt-4 flex gap-3">
            <button type="button" className={cn("btn btn-sm", confirm === "delete" ? "btn-ink" : "btn-ink")} onClick={() => (confirm === "archive" ? void archive(true) : void remove())}>
              {confirm === "archive" ? "Archive" : "Delete"}
            </button>
            <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirm(null)}>
              Keep
            </button>
          </div>
        </div>
      ) : null}
      {error ? <div className="mb-6"><ErrorNote>{error}</ErrorNote></div> : null}

      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field label="SKU" htmlFor="e-sku" error={err("sku")}>
          <input id="e-sku" className="field-boxed" value={f.sku} onChange={(e) => set("sku", e.target.value)} autoCapitalize="characters" />
        </Field>
        <Field label="Price (INR)" htmlFor="e-price" error={err("price")}>
          <input id="e-price" className="field-boxed num" inputMode="numeric" value={f.price} onChange={(e) => set("price", e.target.value)} />
        </Field>
        <Field label="Title" htmlFor="e-name" error={err("name")} className="sm:col-span-2">
          <input id="e-name" className="field-boxed" value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Collection" htmlFor="e-col" error={err("collection")}>
          <select id="e-col" className="field-boxed" value={f.collection} onChange={(e) => set("collection", e.target.value)}>
            {COLLECTIONS.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Category" htmlFor="e-cat" error={err("category")}>
          <input id="e-cat" className="field-boxed" list="e-cats" value={f.category} onChange={(e) => set("category", e.target.value)} />
          <datalist id="e-cats">
            {["Necklace", "Bracelet", "Earrings", "Rings", "Bridal"].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Description" htmlFor="e-desc" className="sm:col-span-2" error={err("description")}>
          <textarea id="e-desc" rows={3} className="field-boxed" value={f.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
      </div>

      <h3 className="label mt-10 !text-[0.625rem] text-champagne-deep">Metal and stone</h3>
      <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field label="Gold purity" htmlFor="e-pur">
          <select id="e-pur" className="field-boxed" value={f.goldPurity} onChange={(e) => set("goldPurity", e.target.value)}>
            {PURITIES.map((p) => (
              <option key={p} value={p}>
                {p || "Not listed"}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Gold weight (g)" htmlFor="e-gw" error={err("goldWeightG")}>
          <input id="e-gw" className="field-boxed num" inputMode="decimal" value={f.goldWeightG} onChange={(e) => set("goldWeightG", e.target.value)} />
        </Field>
        <Field label="Diamond / stone (ct)" htmlFor="e-dc" error={err("diamondCt")}>
          <input id="e-dc" className="field-boxed num" inputMode="decimal" value={f.diamondCt} onChange={(e) => set("diamondCt", e.target.value)} />
        </Field>
        <Field label="Gross weight (g)" htmlFor="e-gr" error={err("grossWeightG")}>
          <input id="e-gr" className="field-boxed num" inputMode="decimal" value={f.grossWeightG} onChange={(e) => set("grossWeightG", e.target.value)} />
        </Field>
      </div>

      <details className="group mt-6 border-y border-obsidian/10">
        <summary className="label flex min-h-12 cursor-pointer list-none items-center justify-between !text-[0.625rem] text-obsidian [&::-webkit-details-marker]:hidden">
          Price breakup (optional)
          <span aria-hidden="true" className="transition-transform duration-300 group-open:rotate-45">+</span>
        </summary>
        <p className="text-[0.8125rem] text-stone">If you fill the breakup, it must add up: the subtotal and GST must equal the price.</p>
        <div className="grid gap-x-6 gap-y-5 py-5 sm:grid-cols-2">
          {(
            [
              ["bGold", "Gold"],
              ["bDiamond", "Diamonds"],
              ["bStone", "Gemstones"],
              ["bMaking", "Making"],
              ["bSubtotal", "Total before GST"],
              ["bGst", "GST amount"],
              ["bGstRate", "GST rate (%)"],
            ] as const
          ).map(([k, label]) => (
            <Field key={k} label={label} htmlFor={`e-${k}`} error={err(`breakup.${k.slice(1).toLowerCase()}`)}>
              <input id={`e-${k}`} className="field-boxed num" inputMode="decimal" value={f[k]} onChange={(e) => set(k, e.target.value)} />
            </Field>
          ))}
        </div>
      </details>

      <h3 className="label mt-10 !text-[0.625rem] text-champagne-deep">Certification</h3>
      <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field label="IGI report number" htmlFor="e-igi" error={err("igiCertNo")}>
          <input id="e-igi" className="field-boxed num" value={f.igiCertNo} onChange={(e) => set("igiCertNo", e.target.value)} />
        </Field>
        <Field label="BIS HUID" htmlFor="e-huid" error={err("huid")} hint="Six letters or digits.">
          <input id="e-huid" className="field-boxed num uppercase" maxLength={6} value={f.huid} onChange={(e) => set("huid", e.target.value.toUpperCase())} />
        </Field>
      </div>

      <h3 className="label mt-10 !text-[0.625rem] text-champagne-deep">Vault</h3>
      <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field label="Vault status" htmlFor="e-status">
          <select id="e-status" className="field-boxed" value={f.status} onChange={(e) => set("status", e.target.value as InventoryStatus)}>
            {INVENTORY_STATUSES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <div className="flex items-end pb-2">
          <label className="flex cursor-pointer items-center gap-3 text-[0.9375rem]">
            <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="size-4 accent-[#0B0A09]" />
            Published on the storefront
          </label>
        </div>
        <Field label="Internal notes" htmlFor="e-notes" className="sm:col-span-2" hint="Visible only inside the vault.">
          <textarea id="e-notes" rows={3} className="field-boxed" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </div>

      <h3 className="label mt-10 !text-[0.625rem] text-champagne-deep">Photographs and certificate</h3>
      {product ? (
        <Media product={product} onProduct={(p) => { setProduct(p); void onChanged(); }} />
      ) : (
        <p className="mt-4 border border-dashed border-obsidian/20 px-4 py-6 text-center text-[0.9375rem] text-stone">Create the piece first, then add up to six photographs and its certificate.</p>
      )}
    </Drawer>
  );
}

/* ---------- Photographs: drag-and-drop uploader, reorder, delete, certificate ---------- */

async function sendFile(csrf: string, file: File, fields: Record<string, string>): Promise<AdminProduct> {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  fd.set("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "same-origin", headers: { "x-csrf-token": csrf } });
  const data = (await res.json().catch(() => ({}))) as { error?: string; product?: AdminProduct };
  if (!res.ok || !data.product) throw new Error(data.error ?? "The upload failed.");
  return data.product;
}

function Media({ product, onProduct }: { product: AdminProduct; onProduct: (p: AdminProduct) => void }) {
  const { csrf, toast } = useAdmin();
  const api = useApi();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const certInput = useRef<HTMLInputElement>(null);
  const keyOf = (i: AdminProduct["images"][number]) => i.key ?? i.src;
  const room = MAX_IMAGES - product.images.length;

  async function addPhotos(list: FileList | File[]) {
    setError(null);
    const files = Array.from(list);
    if (files.length > room) return setError(room === 0 ? "A piece can have up to six photographs. Remove one first." : `Only ${room} more photograph${room === 1 ? "" : "s"} fit on this piece.`);
    setBusy(true);
    let cur = product;
    try {
      for (const file of files) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(`${file.name} is not a JPEG, PNG or WebP photograph.`);
        if (file.size > MAX_BYTES) throw new Error(`${file.name} is over 5 MB.`);
        cur = await sendFile(csrf, file, { kind: "gallery", productId: product.id });
        onProduct(cur);
      }
      toast(files.length === 1 ? "Photograph added." : `${files.length} photographs added.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function addCertificate(file: File) {
    setError(null);
    if (!/^(application\/pdf|image\/jpeg)$/.test(file.type)) return setError("The certificate must be a PDF or a JPG.");
    if (file.size > MAX_BYTES) return setError("The certificate is over 5 MB.");
    setBusy(true);
    try {
      onProduct(await sendFile(csrf, file, { kind: "certificate", productId: product.id }));
      toast("Certificate stored privately.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function reorder(order: string[]) {
    try {
      const res = await api.patch<{ product: AdminProduct }>(`/api/admin/products/${product.id}/images`, { order });
      onProduct(res.product);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reorder.");
    }
  }

  function move(i: number, to: number) {
    if (to < 0 || to >= product.images.length) return;
    const keys = product.images.map(keyOf);
    const [k] = keys.splice(i, 1);
    keys.splice(to, 0, k);
    void reorder(keys);
  }

  async function removeImage(key: string) {
    try {
      const res = await api.del<{ product: AdminProduct }>(`/api/admin/products/${product.id}/images?key=${encodeURIComponent(key)}`);
      onProduct(res.product);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove.");
    }
  }

  async function removeCert() {
    try {
      const res = await api.del<{ product: AdminProduct }>(`/api/admin/products/${product.id}/images?kind=certificate`);
      onProduct(res.product);
      toast("Certificate removed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove.");
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files.length) void addPhotos(e.dataTransfer.files);
  }

  return (
    <div className="mt-4 space-y-6">
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn("border border-dashed px-5 py-8 text-center transition-colors duration-300", over ? "border-champagne-deep bg-ivory" : "border-obsidian/25")}
      >
        <p className="font-serif text-[1.3rem] font-light text-obsidian">Drop photographs here</p>
        <p className="mt-1 text-[0.8125rem] text-stone">
          JPEG, PNG or WebP, up to 5 MB each, {room} of {MAX_IMAGES} places free. Each is resized to 1600 px and converted to WebP.
        </p>
        <button type="button" className="btn btn-line btn-sm mt-4" disabled={busy || room === 0} onClick={() => photoInput.current?.click()}>
          {busy ? "Uploading" : "Choose files"}
        </button>
        <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { if (e.target.files) void addPhotos(e.target.files); e.target.value = ""; }} />
      </div>

      {product.images.length ? (
        <ul className="grid grid-cols-3 gap-3" aria-label="Photographs in display order">
          {product.images.map((img, i) => {
            const k = keyOf(img);
            return (
              <li
                key={k}
                draggable
                onDragStart={() => setDragKey(k)}
                onDragEnd={() => setDragKey(null)}
                onDragOver={(e) => { if (dragKey) e.preventDefault(); }}
                onDrop={(e) => {
                  if (!dragKey || dragKey === k) return;
                  e.preventDefault();
                  e.stopPropagation();
                  move(product.images.findIndex((x) => keyOf(x) === dragKey), i);
                  setDragKey(null);
                }}
                className={cn("border border-obsidian/10 bg-ivory", dragKey === k && "opacity-50")}
              >
                <div className="relative aspect-square">
                  <Image src={img.src} alt={`Photograph ${i + 1}`} fill sizes="160px" quality={60} className="object-contain mix-blend-multiply" />
                  {i === 0 ? <span className="absolute left-1.5 top-1.5"><Tag tone="gold">Cover</Tag></span> : null}
                </div>
                <div className="flex items-center justify-between border-t border-obsidian/10 px-1 py-1">
                  <button type="button" aria-label={`Move photograph ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)} className="size-8 text-obsidian disabled:opacity-25">←</button>
                  <button type="button" onClick={() => void removeImage(k)} className="label !text-[0.5625rem] text-[#8a2f2f]">Remove</button>
                  <button type="button" aria-label={`Move photograph ${i + 1} later`} disabled={i === product.images.length - 1} onClick={() => move(i, i + 1)} className="size-8 text-obsidian disabled:opacity-25">→</button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {product.images.length > 1 ? <p className="text-[0.8125rem] text-stone">The first photograph is the cover. Drag to reorder, or use the arrows.</p> : null}

      <div className="border border-obsidian/10 p-4">
        <p className="label !text-[0.5625rem] text-stone">IGI / BIS certificate (private)</p>
        {product.certificate ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[0.9375rem] text-obsidian">
              On file, {product.certificate.mime === "application/pdf" ? "PDF" : "image"}, {(product.certificate.bytes / 1024).toFixed(0)} KB. Encrypted at rest and never shown on the storefront.
            </p>
            <div className="flex gap-4">
              <a href={`/api/admin/products/${product.id}/certificate`} target="_blank" rel="noopener noreferrer" className="label link-edit !text-[0.625rem] text-obsidian">View</a>
              <button type="button" onClick={() => void removeCert()} className="label !text-[0.625rem] text-[#8a2f2f]">Remove</button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[0.875rem] text-stone">PDF or JPG, up to 5 MB.</p>
            <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => certInput.current?.click()}>Upload certificate</button>
            <input ref={certInput} type="file" accept="application/pdf,image/jpeg" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void addCertificate(file); e.target.value = ""; }} />
          </div>
        )}
      </div>
    </div>
  );
}
