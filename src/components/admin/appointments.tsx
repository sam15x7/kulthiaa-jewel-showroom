"use client";

import { useState } from "react";
import { useApi, useAdmin } from "@/components/admin/ctx";
import type { Data } from "@/components/admin/types";
import { EmptyState, PanelHeader, Tag } from "@/components/admin/ui";
import { WhatsAppDrawer } from "@/components/admin/whatsapp";
import { bookableDates, isDayBookable, isSlotTaken, slotsFor } from "@/lib/booking-rules";
import { cn } from "@/lib/format";
import { formatDayLong, formatDayShort, formatTime12 } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { bookingConfirmationText, clientWaNumber } from "@/lib/whatsapp";

const LIVE = ["requested", "confirmed", "rescheduled"];

export function Appointments({ data }: { data: Data }) {
  const [tab, setTab] = useState<"open" | "done">("open");
  const rows = data.bookings
    .filter((b) => (tab === "open" ? LIVE.includes(b.status) : !LIVE.includes(b.status)))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`) * (tab === "open" ? 1 : -1));
  const waiting = data.bookings.filter((b) => b.status === "requested").length;

  return (
    <section aria-labelledby="ap-h">
      <PanelHeader title="Appointments" description="Private viewing requests from the storefront. Confirm a slot, hold the pieces, then send the client a WhatsApp confirmation." />
      <div className="mt-8 flex gap-2" role="tablist" aria-label="Appointment filter">
        {(
          [
            ["open", `Upcoming${waiting ? ` (${waiting} to confirm)` : ""}`],
            ["done", "Completed and cancelled"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} data-active={tab === k} className="chip" onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="Nothing here">{tab === "open" ? "New requests appear here the moment a client books." : "Finished viewings are kept here."}</EmptyState>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4">
          {rows.map((b) => (
            <li key={b.id}>
              <Card booking={b} data={data} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Card({ booking: b, data }: { booking: Booking; data: Data }) {
  const api = useApi();
  const { toast } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [hold, setHold] = useState(true);
  const [resched, setResched] = useState(false);
  const [date, setDate] = useState(b.date);
  const [time, setTime] = useState(b.time);
  const [wa, setWa] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const open = LIVE.includes(b.status);

  async function act(action: "confirm" | "reschedule" | "complete" | "cancel") {
    setBusy(true);
    setErr(null);
    try {
      await api.patch(`/api/admin/bookings/${b.id}`, { action, ...(action === "confirm" ? { holdPieces: hold && b.skus.length > 0 } : {}), ...(action === "reschedule" ? { date, time } : {}) });
      await Promise.all([data.reload.bookings(), data.reload.products()]);
      setResched(false);
      toast(`${b.ref}: ${action === "confirm" ? "confirmed" : action === "reschedule" ? "rescheduled" : action === "complete" ? "completed" : "cancelled"}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  const dates = bookableDates(28).filter((d) => isDayBookable(d, b.mode));
  const slots = slotsFor(b.mode).filter((t) => !isSlotTaken(data.bookings, b.mode, date, t, b.id));

  return (
    <article className={cn("border bg-alabaster p-5 sm:p-6", b.status === "requested" ? "border-champagne" : "border-obsidian/10")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="label !text-[0.625rem] text-stone">{b.ref}</span>
            {b.status === "requested" ? <Tag tone="gold">Action required</Tag> : <Tag tone={b.status === "confirmed" ? "ink" : "quiet"}>{b.status}</Tag>}
            <Tag>{b.mode === "showroom" ? "Showroom" : "Video"}</Tag>
          </div>
          <h3 className="mt-3 font-serif text-[1.7rem] font-light leading-tight text-obsidian">{b.name}</h3>
          <p className="mt-1 text-[0.9375rem] text-stone">
            <span className="num text-obsidian">{formatDayLong(b.date)}, {formatTime12(b.time)} IST</span>
            {" · "}
            {b.occasion}
            {" · "}
            <a className="num link-quiet" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`}>{b.phone}</a>
          </p>
          {b.skus.length ? <p className="num mt-2 text-[0.875rem] text-obsidian">Pieces: {b.skus.join(", ")}</p> : null}
          {b.notes ? <p className="mt-2 max-w-xl text-[0.9375rem] italic text-stone">“{b.notes}”</p> : null}
        </div>
        <details className="text-[0.8125rem] text-stone">
          <summary className="label cursor-pointer !text-[0.5625rem]">History</summary>
          <ul className="mt-2 space-y-1">
            {b.history.map((h, i) => (
              <li key={i}>
                <span className="num">{new Date(h.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</span> {h.text}
              </li>
            ))}
          </ul>
        </details>
      </div>

      {err ? <p role="alert" className="mt-3 text-[0.875rem] text-[#8a2f2f]">{err}</p> : null}

      {open ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-obsidian/10 pt-5">
          {b.status === "requested" ? (
            <>
              <button className="btn btn-ink btn-sm" disabled={busy} onClick={() => void act("confirm")}>Confirm</button>
              {b.skus.length ? (
                <label className="flex cursor-pointer items-center gap-2 text-[0.875rem] text-stone">
                  <input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} className="size-4 accent-[#0B0A09]" /> Hold the pieces
                </label>
              ) : null}
            </>
          ) : (
            <button className="btn btn-ink btn-sm" disabled={busy} onClick={() => void act("complete")}>Mark completed</button>
          )}
          <button className="btn btn-line btn-sm" onClick={() => setWa(true)}>WhatsApp confirmation</button>
          <button className="btn btn-line btn-sm" onClick={() => setResched((v) => !v)}>Reschedule</button>
          {b.skus.length ? <a className="btn btn-line btn-sm" href={`/api/admin/dossier?booking=${encodeURIComponent(b.id)}`} target="_blank" rel="noopener noreferrer">Dossier PDF</a> : null}
          <button className="label link-edit ml-auto !text-[0.625rem] text-[#8a2f2f]" disabled={busy} onClick={() => void act("cancel")}>Cancel booking</button>
        </div>
      ) : null}

      {resched ? (
        <div className="mt-4 grid gap-4 border border-obsidian/10 bg-ivory p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor={`d-${b.id}`} className="field-label mb-1.5 block">New day</label>
            <select id={`d-${b.id}`} className="field-boxed" value={date} onChange={(e) => { setDate(e.target.value); setTime(""); }}>
              <option value="" disabled>Choose a day</option>
              {dates.map((d) => <option key={d} value={d}>{formatDayShort(d)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`t-${b.id}`} className="field-label mb-1.5 block">New time (IST)</label>
            <select id={`t-${b.id}`} className="field-boxed" value={time} onChange={(e) => setTime(e.target.value)}>
              <option value="" disabled>Choose a time</option>
              {slots.map((t) => <option key={t} value={t}>{formatTime12(t)}</option>)}
            </select>
          </div>
          <button className="btn btn-ink btn-sm" disabled={busy || !date || !time} onClick={() => void act("reschedule")}>Save new time</button>
        </div>
      ) : null}

      <WhatsAppDrawer open={wa} onClose={() => setWa(false)} heading={`Confirm ${b.ref}`} to={`${b.name}, ${b.phone}`} initialText={bookingConfirmationText(b)} phone={clientWaNumber(b.phone, b.sample)} />
    </article>
  );
}
