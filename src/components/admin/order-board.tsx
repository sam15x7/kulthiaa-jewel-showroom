"use client";

import { useId, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { useToday } from "@/components/admin/hooks";
import { Field, PanelHeader, Tag } from "@/components/admin/ui";
import { WhatsAppPreview } from "@/components/admin/whatsapp-preview";
import { IconClock, IconClose, IconGrip, IconPlus, IconWhatsApp } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { cn, pluralise } from "@/lib/format";
import { useAllProducts } from "@/lib/inventory";
import { addOrder, advanceOrder, moveOrder, nextStage, noteWhatsAppUpdate, useOrders } from "@/lib/orders";
import { addDaysISO, daysBetween, formatDayShort, formatTime12, istDateTime, relativeDay } from "@/lib/time";
import { KARIGAR_STAGES, type KarigarOrder, type KarigarStage } from "@/lib/types";
import { orderStatusText } from "@/lib/whatsapp";

const DEFAULT_KARIGARS = ["Bablu", "Sanjay", "Rafique", "Haran", "Mintu"];

export function OrderBoard() {
  const orders = useOrders();
  const today = useToday();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<KarigarStage | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const byStage = useMemo(() => {
    const map = new Map<KarigarStage, KarigarOrder[]>(KARIGAR_STAGES.map((s) => [s, []]));
    for (const o of orders) map.get(o.stage)?.push(o);
    for (const list of map.values()) list.sort((a, b) => a.due.localeCompare(b.due));
    return map;
  }, [orders]);

  const open = orders.filter((o) => o.stage !== "Delivered");
  const overdue = open.filter((o) => o.due < today).length;
  const previewOrder = orders.find((o) => o.id === previewId);

  function onDrop(e: DragEvent, stage: KarigarStage) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || dragId;
    if (id) moveOrder(id, stage);
    setDragId(null);
    setOverStage(null);
  }

  return (
    <div>
      <PanelHeader
        title="Bridal orders"
        description={`${pluralise(open.length, "open order")}${overdue ? `, ${overdue} past the promised date` : ""}. Drag a card to the next stage, or use its buttons.`}
        actions={
          <button type="button" className="btn btn-ink btn-sm" onClick={() => setCreating(true)}>
            <IconPlus size={16} />
            New order
          </button>
        }
      />

      <div className="-mx-[var(--gutter)] mt-6 overflow-x-auto px-[var(--gutter)] pb-4">
        <div className="grid min-w-max grid-flow-col auto-cols-[16.5rem] gap-4 xl:min-w-0 xl:auto-cols-fr xl:grid-flow-col">
          {KARIGAR_STAGES.map((stage, stageIndex) => {
            const list = byStage.get(stage) ?? [];
            const isOver = overStage === stage && dragId !== null;
            return (
              <section
                key={stage}
                aria-label={`${stage}, ${pluralise(list.length, "order")}`}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overStage !== stage) setOverStage(stage);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStage(null);
                }}
                onDrop={(e) => onDrop(e, stage)}
                className={cn(
                  "flex min-h-[22rem] flex-col border-t-2 bg-bone/60 p-3 transition-colors",
                  stage === "Delivered" ? "border-linen" : "border-obsidian",
                  isOver && "bg-champagne-pale/50 outline outline-1 -outline-offset-1 outline-champagne",
                )}
              >
                <header className="flex items-baseline justify-between gap-2 px-1 pb-3 pt-1">
                  <h3 className="font-sans text-[0.9375rem] font-semibold text-obsidian">
                    <span className="num mr-2 text-[0.8125rem] font-medium text-stone">{stageIndex + 1}</span>
                    {stage}
                  </h3>
                  <span className="num text-[0.8125rem] font-semibold text-stone" aria-hidden="true">
                    {list.length}
                  </span>
                </header>
                {list.length === 0 ? (
                  <p className="mx-1 mt-1 border border-dashed border-linen px-3 py-6 text-center text-[0.8125rem] text-stone">
                    Nothing at this stage
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {list.map((order) => (
                      <li key={order.id}>
                        <OrderCard
                          order={order}
                          today={today}
                          dragging={dragId === order.id}
                          onDragStart={() => setDragId(order.id)}
                          onDragEnd={() => {
                            setDragId(null);
                            setOverStage(null);
                          }}
                          onPreview={() => setPreviewId(order.id)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>

      <WhatsAppPreview
        key={previewOrder?.id ?? "none"}
        open={Boolean(previewOrder)}
        onClose={() => setPreviewId(null)}
        heading="WhatsApp status update"
        description={previewOrder ? `Order ${previewOrder.ref}, now at ${previewOrder.stage}` : undefined}
        to={previewOrder ? `${previewOrder.client}, ${previewOrder.city}` : ""}
        initialText={previewOrder ? orderStatusText(previewOrder) : ""}
        phone={null}
        onOpened={() => previewOrder && noteWhatsAppUpdate(previewOrder.id, previewOrder.stage)}
      />

      <NewOrderSheet open={creating} onClose={() => setCreating(false)} today={today} knownKarigars={orders.map((o) => o.karigar)} />
    </div>
  );
}

function OrderCard({
  order,
  today,
  dragging,
  onDragStart,
  onDragEnd,
  onPreview,
}: {
  order: KarigarOrder;
  today: string;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onPreview: () => void;
}) {
  const index = KARIGAR_STAGES.indexOf(order.stage);
  const next = nextStage(order.stage);
  const delivered = order.stage === "Delivered";
  const late = !delivered && daysBetween(today, order.due) < 0;
  const selectId = useId();

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", order.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group border border-linen bg-white p-4 shadow-[0_1px_0_rgb(18_18_18/0.03)] transition-shadow hover:shadow-plate",
        dragging && "opacity-40",
        delivered && "bg-white/70",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="num flex items-center gap-2 text-[0.8125rem] text-stone">
          {order.ref}
          {order.sample ? <Tag>Sample</Tag> : null}
        </p>
        <IconGrip size={16} className="mt-0.5 shrink-0 text-linen transition-colors group-hover:text-stone" />
      </div>

      <p className="mt-1.5 font-semibold text-obsidian">
        {order.client}
        <span className="font-normal text-stone">, {order.city}</span>
      </p>
      <p className="mt-1 line-clamp-3 text-[0.875rem] leading-snug text-ink">{order.piece}</p>

      <div
        role="img"
        aria-label={`Stage ${index + 1} of ${KARIGAR_STAGES.length}: ${order.stage}`}
        className="mt-3 flex gap-0.5"
      >
        {KARIGAR_STAGES.map((s, i) => (
          <span key={s} className={cn("h-1 flex-1 rounded-full", i <= index ? "bg-obsidian" : "bg-linen")} />
        ))}
      </div>

      <dl className="mt-3 space-y-1 text-[0.8125rem]">
        <div className="flex justify-between gap-3">
          <dt className="text-stone">Karigar</dt>
          <dd className="font-medium text-ink">{order.karigar}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-stone">{delivered ? "Promised" : "Due"}</dt>
          <dd className={cn("text-right font-medium", late ? "text-oxblood" : "text-ink")}>
            {formatDayShort(order.due)}
            {!delivered ? (
              <span className="block text-[0.75rem] font-normal text-stone">
                {late ? `${Math.abs(daysBetween(today, order.due))} days late` : relativeDay(order.due, today)}
              </span>
            ) : null}
          </dd>
        </div>
        {order.sku ? (
          <div className="flex justify-between gap-3">
            <dt className="text-stone">Piece</dt>
            <dd className="num font-medium text-ink">{order.sku}</dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-4 space-y-2">
        {next ? (
          <button type="button" className="btn btn-ink btn-sm min-h-9 w-full px-3 py-1.5" onClick={() => advanceOrder(order.id)}>
            Move to {next}
          </button>
        ) : (
          <p className="text-[0.8125rem] font-semibold text-moss">Delivered to the client</p>
        )}
        <button
          type="button"
          onClick={onPreview}
          aria-label={`Prepare a WhatsApp status update for ${order.client}`}
          className="btn btn-line btn-sm min-h-9 w-full px-3 py-1.5"
        >
          <IconWhatsApp size={16} />
          WhatsApp update
        </button>
      </div>

      <details className="mt-3 border-t border-linen pt-3 text-[0.8125rem]">
        <summary className="cursor-pointer font-semibold text-champagne-deep">History and details</summary>
        <div className="mt-3 space-y-3">
          {order.notes ? <p className="leading-snug text-ink">{order.notes}</p> : null}
          {order.occasionDate ? (
            <p className="text-stone">
              Needed by <span className="font-medium text-ink">{formatDayShort(order.occasionDate)}</span>
            </p>
          ) : null}
          <div>
            <label htmlFor={selectId} className="field-label mb-1">
              Move to stage
            </label>
            <select
              id={selectId}
              className="field-boxed h-9 py-0"
              value={order.stage}
              onChange={(e) => moveOrder(order.id, e.target.value as KarigarStage)}
            >
              {KARIGAR_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <ol className="space-y-1.5 border-l border-linen pl-3">
            {[...order.log]
              .reverse()
              .slice(0, 6)
              .map((entry, i) => {
                const at = istDateTime(entry.at);
                return (
                  <li key={`${entry.at}-${i}`} className="leading-snug">
                    <span className="text-ink">{entry.text}</span>
                    <span className="flex items-center gap-1 text-[0.75rem] text-stone">
                      <IconClock size={12} />
                      {formatDayShort(at.date)}, {formatTime12(at.time)}
                    </span>
                  </li>
                );
              })}
          </ol>
        </div>
      </details>
    </article>
  );
}

function NewOrderSheet({
  open,
  onClose,
  today,
  knownKarigars,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  knownKarigars: string[];
}) {
  return (
    <Sheet open={open} onClose={onClose} label="New bridal order" panelClassName="max-w-lg">
      <NewOrderForm onClose={onClose} today={today} knownKarigars={knownKarigars} />
    </Sheet>
  );
}

function NewOrderForm({ onClose, today, knownKarigars }: { onClose: () => void; today: string; knownKarigars: string[] }) {
  const products = useAllProducts();
  const karigars = useMemo(() => [...new Set([...DEFAULT_KARIGARS, ...knownKarigars])], [knownKarigars]);
  const listId = useId();
  const [form, setForm] = useState({
    client: "",
    city: "",
    piece: "",
    sku: "",
    karigar: DEFAULT_KARIGARS[0],
    due: addDaysISO(today, 30),
    occasionDate: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const set = <K extends keyof typeof form>(key: K, value: string) => setForm((f) => ({ ...f, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!form.client.trim()) next.client = "Add the client's first name and initial.";
    if (!form.piece.trim()) next.piece = "Describe the piece.";
    if (!form.karigar.trim()) next.karigar = "Choose or type a karigar.";
    if (!form.due) next.due = "Set the promised date.";
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`o-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    addOrder({
      client: form.client.trim(),
      city: form.city.trim() || "Kolkata",
      piece: form.piece.trim(),
      sku: form.sku || undefined,
      karigar: form.karigar.trim(),
      due: form.due,
      occasionDate: form.occasionDate || undefined,
      notes: form.notes.trim() || undefined,
    });
    onClose();
  }

  return (
    <form onSubmit={submit} noValidate className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-linen px-6 py-5">
        <div>
          <h2 className="font-serif text-[1.75rem] leading-tight text-obsidian">New bridal order</h2>
          <p className="mt-1 text-[0.875rem] text-stone">It starts at Design Approved and appears in the first column.</p>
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
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Client" htmlFor="o-client" error={errors.client} hint="First name and initial, for example Ananya M.">
            <input
              id="o-client"
              className="field-boxed"
              value={form.client}
              onChange={(e) => set("client", e.target.value)}
              autoComplete="off"
              aria-invalid={Boolean(errors.client)}
            />
          </Field>
          <Field label="City" htmlFor="o-city">
            <input id="o-city" className="field-boxed" value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Kolkata" autoComplete="off" />
          </Field>
        </div>

        <Field label="Piece" htmlFor="o-piece" error={errors.piece}>
          <textarea
            id="o-piece"
            rows={2}
            className="field-boxed resize-y"
            value={form.piece}
            onChange={(e) => set("piece", e.target.value)}
            placeholder="Polki bridal necklace with earrings and maang tikka"
            aria-invalid={Boolean(errors.piece)}
          />
        </Field>

        <Field label="Based on a catalogue piece" htmlFor="o-sku" hint="Optional. Leave empty for a fully bespoke design.">
          <select id="o-sku" className="field-boxed" value={form.sku} onChange={(e) => set("sku", e.target.value)}>
            <option value="">No catalogue piece</option>
            {products.map((p) => (
              <option key={p.sku} value={p.sku}>
                {p.sku}, {p.name}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Karigar" htmlFor="o-karigar" error={errors.karigar}>
            <input
              id="o-karigar"
              className="field-boxed"
              list={listId}
              value={form.karigar}
              onChange={(e) => set("karigar", e.target.value)}
              autoComplete="off"
            />
            <datalist id={listId}>
              {karigars.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
          </Field>
          <Field label="Promised date" htmlFor="o-due" error={errors.due}>
            <input id="o-due" type="date" className="field-boxed" value={form.due} onChange={(e) => set("due", e.target.value)} aria-invalid={Boolean(errors.due)} />
          </Field>
        </div>

        <Field label="Occasion date" htmlFor="o-occasion" hint="Optional. The wedding or event the piece is for.">
          <input id="o-occasion" type="date" className="field-boxed" value={form.occasionDate} onChange={(e) => set("occasionDate", e.target.value)} />
        </Field>

        <Field label="Notes" htmlFor="o-notes">
          <textarea id="o-notes" rows={3} className="field-boxed resize-y" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-linen bg-ivory px-6 py-4">
        <button type="button" className="btn btn-line btn-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-ink btn-sm">
          Create order
        </button>
      </div>
    </form>
  );
}
