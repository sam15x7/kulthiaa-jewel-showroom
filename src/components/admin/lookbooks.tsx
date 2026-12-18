"use client";

import { useMemo, useState } from "react";
import { useAdmin, useApi, useResource } from "@/components/admin/ctx";
import type { Data } from "@/components/admin/types";
import { Drawer, EmptyState, ErrorNote, Field, Loading, PanelHeader, Tag, Thumb } from "@/components/admin/ui";
import { IconCheck, IconCopy, IconWhatsApp } from "@/components/icons";
import { formatINR } from "@/lib/format";

interface Row {
  id: string;
  clientName: string;
  skus: string[];
  showPrices: boolean;
  hasPin: boolean;
  active: boolean;
  expiresAt: string;
  createdBy: string;
  revokedAt: string | null;
  views: number;
}

export function Lookbooks({ data }: { data: Data }) {
  const api = useApi();
  const { toast } = useAdmin();
  const list = useResource<{ lookbooks: Row[] }>("/api/admin/lookbooks");
  const [open, setOpen] = useState(false);

  async function revoke(id: string) {
    try {
      await api.del(`/api/admin/lookbooks/${id}`);
      toast("Link revoked. It no longer opens.");
      await list.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not revoke.");
    }
  }

  return (
    <section aria-labelledby="lb-h">
      <PanelHeader title="Private lookbooks" description="A private page for one client: two to eight pieces, an expiry, an optional PIN. The link is shown once and cannot be recovered." actions={<button className="btn btn-ink btn-sm" onClick={() => setOpen(true)}>New lookbook</button>} />
      <div className="mt-8">
        {list.loading ? <Loading /> : list.data?.lookbooks.length ? (
          <ul className="grid gap-3">
            {list.data.lookbooks.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-4 border border-obsidian/10 bg-alabaster p-5">
                <div>
                  <p className="font-serif text-[1.4rem] font-light text-obsidian">{l.clientName}</p>
                  <p className="num mt-1 text-[0.8125rem] text-stone">{l.skus.join(", ")}</p>
                  <p className="mt-1 text-[0.8125rem] text-stone">By {l.createdBy}. {l.views} {l.views === 1 ? "view" : "views"}. Prices {l.showPrices ? "shown" : "hidden"}{l.hasPin ? ", PIN protected" : ""}.</p>
                </div>
                <div className="flex items-center gap-4">
                  {l.revokedAt ? <Tag>Revoked</Tag> : l.active ? <Tag tone="gold">Open until {new Date(l.expiresAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</Tag> : <Tag>Expired</Tag>}
                  {l.active ? <button className="label !text-[0.5625rem] text-[#8a2f2f]" onClick={() => void revoke(l.id)}>Revoke</button> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No lookbooks yet">Prepare one for a client before they visit, or to follow up after a viewing.</EmptyState>
        )}
      </div>
      {open ? <Create data={data} onClose={() => setOpen(false)} onDone={list.reload} /> : null}
    </section>
  );
}

function Create({ data, onClose, onDone }: { data: Data; onClose: () => void; onDone: () => Promise<void> }) {
  const api = useApi();
  const [client, setClient] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [prices, setPrices] = useState(false);
  const [days, setDays] = useState(7);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ url: string; whatsappUrl: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const pool = useMemo(
    () => data.products.filter((p) => p.published && !p.archived && `${p.sku} ${p.name}`.toLowerCase().includes(q.trim().toLowerCase())),
    [data.products, q],
  );
  const toggle = (sku: string) => setPicked((c) => (c.includes(sku) ? c.filter((x) => x !== sku) : c.length < 8 ? [...c, sku] : c));
  const valid = client.trim().length >= 2 && picked.length >= 2 && (pin === "" || /^\d{4}$/.test(pin));

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ url: string; whatsappUrl: string }>("/api/admin/lookbooks", { clientName: client.trim(), skus: picked, showPrices: prices, days, ...(pin ? { pin } : {}) });
      setMade(res);
      await onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the lookbook.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!made) return;
    await navigator.clipboard.writeText(made.url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (made) {
    return (
      <Drawer open onClose={onClose} title="Lookbook ready" eyebrow="Shown once">
        <p className="text-[0.9375rem] text-stone">Copy the link now. For your security it is not stored in a recoverable form, so it cannot be shown again.</p>
        <p className="num mt-5 break-all border border-obsidian/10 bg-ivory p-4 text-[0.8125rem]">{made.url}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a className="btn btn-ink btn-sm" href={made.whatsappUrl} target="_blank" rel="noopener noreferrer"><IconWhatsApp size={18} /> Share on WhatsApp</a>
          <button className="btn btn-line btn-sm" onClick={() => void copy()}>{copied ? <IconCheck size={16} /> : <IconCopy size={16} />} {copied ? "Copied" : "Copy link"}</button>
        </div>
        {pin ? <p className="mt-5 text-[0.875rem] text-stone">Share the PIN <span className="num text-obsidian">{pin}</span> with the client separately.</p> : null}
      </Drawer>
    );
  }

  return (
    <Drawer open onClose={onClose} wide title="New private lookbook" eyebrow="VIP" footer={<button className="btn btn-ink w-full" disabled={!valid || busy} onClick={create}>{busy ? "Creating" : `Create lookbook (${picked.length} pieces)`}</button>}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Client name" htmlFor="l-c" className="sm:col-span-2"><input id="l-c" className="field-boxed" value={client} onChange={(e) => setClient(e.target.value)} /></Field>
        <Field label="Link stays open for" htmlFor="l-d">
          <select id="l-d" className="field-boxed" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
          </select>
        </Field>
        <Field label="PIN (optional)" htmlFor="l-p" hint="Four digits. Share it separately.">
          <input id="l-p" inputMode="numeric" maxLength={4} className="field-boxed num" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <label className="flex cursor-pointer items-center gap-3 text-[0.9375rem] sm:col-span-2">
          <input type="checkbox" checked={prices} onChange={(e) => setPrices(e.target.checked)} className="size-4 accent-[#0B0A09]" /> Show prices on the lookbook
        </label>
      </div>
      <h3 className="label mt-8 !text-[0.625rem] text-champagne-deep">Choose 2 to 8 pieces ({picked.length} chosen)</h3>
      <input className="field-boxed mt-3" placeholder="Search SKU or name" aria-label="Search pieces" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-3 max-h-80 overflow-y-auto border border-obsidian/10">
        {pool.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-4 border-b border-obsidian/10 px-3 py-2.5 hover:bg-ivory">
              <input type="checkbox" checked={picked.includes(p.sku)} onChange={() => toggle(p.sku)} className="size-4 accent-[#0B0A09]" />
              <Thumb src={p.images[0]?.src} sku={p.sku} />
              <span className="min-w-0 flex-1"><span className="label block !text-[0.5625rem] text-stone">{p.sku}</span><span className="block truncate text-[0.9375rem]">{p.name}</span></span>
              <span className="price text-[1.05rem]">{formatINR(p.price)}</span>
            </label>
          </li>
        ))}
      </ul>
      {error ? <div className="mt-4"><ErrorNote>{error}</ErrorNote></div> : null}
    </Drawer>
  );
}
