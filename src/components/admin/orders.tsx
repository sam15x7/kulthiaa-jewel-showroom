"use client";

import { useState } from "react";
import { useAdmin, useApi } from "@/components/admin/ctx";
import type { Data } from "@/components/admin/types";
import { Drawer, EmptyState, ErrorNote, Field, PanelHeader, Tag } from "@/components/admin/ui";
import { WhatsAppDrawer } from "@/components/admin/whatsapp";
import { istTodayISO, relativeDay, formatDayShort } from "@/lib/time";
import { KARIGAR_STAGES, type KarigarOrder, type KarigarStage } from "@/lib/types";
import { clientWaNumber, orderStatusText } from "@/lib/whatsapp";

export function Orders({ data }: { data: Data }) {
  const [adding, setAdding] = useState(false);
  const [wa, setWa] = useState<{ order: KarigarOrder; stage: KarigarStage } | null>(null);
  const today = istTodayISO();

  return (
    <section aria-labelledby="or-h">
      <PanelHeader
        title="Karigar orders"
        description="Bridal and bespoke work from design approval to delivery. Move an order forward, then tell the client."
        actions={<button className="btn btn-ink btn-sm" onClick={() => setAdding(true)}>New order</button>}
      />
      {data.orders.length === 0 ? (
        <div className="mt-8"><EmptyState title="No orders yet">Create the first bespoke order to start tracking it.</EmptyState></div>
      ) : (
        <div className="-mx-[var(--gutter)] mt-8 overflow-x-auto px-[var(--gutter)] pb-4 lg:mx-0 lg:px-0" tabIndex={0} aria-label="Order pipeline, scroll sideways">
          <ol className="flex gap-4">
            {KARIGAR_STAGES.map((stage, i) => {
              const col = data.orders.filter((o) => o.stage === stage);
              return (
                <li key={stage} className="w-[300px] min-w-[276px] shrink-0">
                  <header className="flex items-baseline justify-between border-b border-obsidian/20 pb-3">
                    <h3 className="flex items-baseline gap-3">
                      <span className="num font-serif text-[1.6rem] font-light text-champagne-deep">{String(i + 1).padStart(2, "0")}</span>
                      <span className="label !text-[0.5625rem] text-obsidian">{stage}</span>
                    </h3>
                    <span className="num text-[0.875rem] text-stone">{col.length}</span>
                  </header>
                  <ul className="mt-4 grid gap-3">
                    {col.map((o) => (
                      <li key={o.id}>
                        <OrderCard order={o} today={today} data={data} onTell={(stage) => setWa({ order: o, stage })} />
                      </li>
                    ))}
                    {col.length === 0 ? <li className="border border-dashed border-obsidian/15 px-4 py-6 text-center text-[0.8125rem] text-stone">Empty</li> : null}
                  </ul>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {adding ? <NewOrder onClose={() => setAdding(false)} onDone={() => data.reload.orders()} /> : null}
      {wa ? (
        <WhatsAppDrawer open onClose={() => setWa(null)} heading={`Update ${wa.order.client}`} to={`${wa.order.client}, ${wa.order.city}`} initialText={orderStatusText(wa.order, wa.stage)} phone={clientWaNumber("", true)} />
      ) : null}
    </section>
  );
}

function OrderCard({ order: o, today, data, onTell }: { order: KarigarOrder; today: string; data: Data; onTell: (stage: KarigarStage) => void }) {
  const api = useApi();
  const { toast } = useAdmin();
  const [busy, setBusy] = useState(false);
  const idx = KARIGAR_STAGES.indexOf(o.stage);
  const next = KARIGAR_STAGES[idx + 1];
  const late = o.stage !== "Delivered" && o.due < today;

  async function advance() {
    if (!next) return;
    setBusy(true);
    try {
      await api.patch(`/api/admin/orders/${o.id}`, { stage: next });
      await data.reload.orders();
      toast(`${o.ref} moved to ${next}.`);
      onTell(next);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not move the order.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="border border-obsidian/10 bg-alabaster p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="label !text-[0.5625rem] text-stone">{o.ref}</span>
        {late ? <Tag tone="gold">Action required</Tag> : null}
      </div>
      <h4 className="mt-2 font-serif text-[1.3rem] font-light leading-tight text-obsidian">{o.piece}</h4>
      <p className="mt-1 text-[0.875rem] text-stone">{o.client}, {o.city}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[0.8125rem]">
        <dt className="text-stone">Karigar</dt><dd className="text-obsidian">{o.karigar}</dd>
        <dt className="text-stone">Due</dt><dd className="num text-obsidian">{formatDayShort(o.due)} <span className="text-stone">({relativeDay(o.due, today)})</span></dd>
      </dl>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-obsidian/10 pt-3">
        {next ? <button className="label link-edit !text-[0.5625rem] text-obsidian" disabled={busy} onClick={() => void advance()}>Advance to {next}<span className="arrow" aria-hidden="true">→</span></button> : <span className="label !text-[0.5625rem] text-champagne-deep">Delivered</span>}
        <button className="label !text-[0.5625rem] text-stone hover:text-obsidian" onClick={() => onTell(o.stage)}>Tell client</button>
      </div>
    </article>
  );
}

function NewOrder({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const api = useApi();
  const { toast } = useAdmin();
  const [f, setF] = useState({ client: "", city: "", piece: "", sku: "", karigar: "", due: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((c) => ({ ...c, [k]: v }));

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/admin/orders", { client: f.client, city: f.city, piece: f.piece, karigar: f.karigar, due: f.due, ...(f.sku ? { sku: f.sku } : {}), ...(f.notes ? { notes: f.notes } : {}) });
      await onDone();
      toast("Order created.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the order.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer open onClose={onClose} title="New karigar order" eyebrow="Bespoke" footer={<button className="btn btn-ink w-full" onClick={save} disabled={busy || !f.client || !f.piece || !f.karigar || !f.due || !f.city}>{busy ? "Saving" : "Create order"}</button>}>
      <div className="grid gap-5">
        <Field label="Client (first name and initial)" htmlFor="o-c"><input id="o-c" className="field-boxed" value={f.client} onChange={(e) => set("client", e.target.value)} /></Field>
        <Field label="City" htmlFor="o-city"><input id="o-city" className="field-boxed" value={f.city} onChange={(e) => set("city", e.target.value)} /></Field>
        <Field label="Piece" htmlFor="o-p"><input id="o-p" className="field-boxed" value={f.piece} onChange={(e) => set("piece", e.target.value)} placeholder="Polki bridal necklace set" /></Field>
        <Field label="Reference SKU (optional)" htmlFor="o-s"><input id="o-s" className="field-boxed" value={f.sku} onChange={(e) => set("sku", e.target.value)} /></Field>
        <Field label="Karigar" htmlFor="o-k"><input id="o-k" className="field-boxed" value={f.karigar} onChange={(e) => set("karigar", e.target.value)} /></Field>
        <Field label="Promised date" htmlFor="o-d"><input id="o-d" type="date" className="field-boxed" value={f.due} onChange={(e) => set("due", e.target.value)} /></Field>
        <Field label="Notes (optional)" htmlFor="o-n"><textarea id="o-n" rows={3} className="field-boxed" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        {error ? <ErrorNote>{error}</ErrorNote> : null}
      </div>
    </Drawer>
  );
}
