"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useToday } from "@/components/admin/hooks";
import { EmptyState, PanelHeader, Tag } from "@/components/admin/ui";
import { WhatsAppComposer, WhatsAppPreview } from "@/components/admin/whatsapp-preview";
import {
  IconCalendar,
  IconCheck,
  IconClock,
  IconClose,
  IconGem,
  IconPhone,
  IconStore,
  IconVideo,
  IconWhatsApp,
} from "@/components/icons";
import { Sheet } from "@/components/sheet";
import {
  bookableDates,
  confirmBooking,
  isDayBookable,
  isSlotTaken,
  rescheduleBooking,
  setBookingStatus,
  slotsFor,
  useBookings,
} from "@/lib/bookings";
import { cn, pluralise } from "@/lib/format";
import { useAllProducts, useInventory } from "@/lib/inventory";
import {
  formatDayLong,
  formatDayShort,
  formatTime12,
  istDateTime,
  localEquivalent,
  relativeDay,
  zoneLabel,
} from "@/lib/time";
import type { Booking, BookingStatus } from "@/lib/types";
import { bookingConfirmationText, clientWaNumber } from "@/lib/whatsapp";

type FilterId = "confirm" | "upcoming" | "past" | "all";

const FILTERS: Array<{ id: FilterId; label: string; test: (b: Booking) => boolean }> = [
  { id: "confirm", label: "To confirm", test: (b) => b.status === "requested" },
  { id: "upcoming", label: "Upcoming", test: (b) => b.status === "confirmed" || b.status === "rescheduled" },
  { id: "past", label: "Past", test: (b) => b.status === "completed" || b.status === "cancelled" },
  { id: "all", label: "All", test: () => true },
];

const byWhen = (a: Booking, b: Booking) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

function sortFor(filter: FilterId, list: Booking[]): Booking[] {
  const out = [...list];
  if (filter === "confirm") return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (filter === "past") return out.sort((a, b) => byWhen(b, a));
  if (filter === "upcoming") return out.sort(byWhen);
  const active = out.filter((b) => b.status !== "completed" && b.status !== "cancelled").sort(byWhen);
  const done = out.filter((b) => b.status === "completed" || b.status === "cancelled").sort((a, b) => byWhen(b, a));
  return [...active, ...done];
}

export function AppointmentQueue() {
  const bookings = useBookings();
  const today = useToday();
  const [picked, setPicked] = useState<FilterId | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [messageId, setMessageId] = useState<string | null>(null);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, bookings.filter(f.test).length])) as Record<FilterId, number>,
    [bookings],
  );
  // With nothing waiting for confirmation the queue opens on what is coming up.
  const filter: FilterId = picked ?? (counts.confirm > 0 ? "confirm" : counts.upcoming > 0 ? "upcoming" : "all");
  const list = useMemo(() => sortFor(filter, bookings.filter(FILTERS.find((f) => f.id === filter)!.test)), [bookings, filter]);

  const confirming = bookings.find((b) => b.id === confirmId);
  const messaging = bookings.find((b) => b.id === messageId);

  return (
    <div>
      <PanelHeader
        title="Private appointments"
        description="Every viewing request from the storefront, with the pieces the client chose. Confirm, move or close each one."
        actions={
          <span className="inline-flex items-center gap-2.5 text-[0.8125rem] text-stone">
            <span className="live-dot" aria-hidden="true" />
            New requests appear here the moment they are made
          </span>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter appointments">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setPicked(f.id)}>
            {f.label}
            <span className="num text-[0.8125rem] opacity-70">{counts[f.id]}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {list.length === 0 ? (
          <EmptyState
            title={filter === "confirm" ? "Nothing waiting for confirmation" : "No appointments here"}
            action={
              <Link href="/catalog" className="btn btn-line btn-sm">
                Make a test booking on the storefront
              </Link>
            }
          >
            Requests made on the storefront land in this queue straight away, with the pieces the client attached.
          </EmptyState>
        ) : (
          list.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              today={today}
              onConfirm={() => setConfirmId(booking.id)}
              onMessage={() => setMessageId(booking.id)}
            />
          ))
        )}
      </div>

      <ConfirmViewing key={confirming?.id ?? "none"} booking={confirming} onClose={() => setConfirmId(null)} />

      <WhatsAppPreview
        key={messaging?.id ?? "none-msg"}
        open={Boolean(messaging)}
        onClose={() => setMessageId(null)}
        heading="Confirmation message"
        description={messaging ? `${formatDayLong(messaging.date)}, ${formatTime12(messaging.time)} IST` : undefined}
        to={messaging ? `${messaging.name}, ${messaging.phone}` : ""}
        initialText={messaging ? bookingConfirmationText(messaging) : ""}
        phone={messaging ? clientWaNumber(messaging.phone, messaging.sample) : null}
      />
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- */

const PILL: Record<BookingStatus, { label: string; className: string; icon: "clock" | "check" | "calendar" | "close" }> = {
  requested: { label: "Needs confirmation", className: "bg-champagne-pale text-champagne-deep", icon: "clock" },
  confirmed: { label: "Confirmed", className: "bg-moss/10 text-moss", icon: "check" },
  rescheduled: { label: "Rescheduled", className: "bg-champagne-pale/60 text-champagne-deep", icon: "calendar" },
  completed: { label: "Completed", className: "bg-bone text-stone", icon: "check" },
  cancelled: { label: "Cancelled", className: "bg-bone text-oxblood", icon: "close" },
};

function StatusPill({ status }: { status: BookingStatus }) {
  const meta = PILL[status];
  const Icon = { clock: IconClock, check: IconCheck, calendar: IconCalendar, close: IconClose }[meta.icon];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.8125rem] font-semibold", meta.className)}>
      <Icon size={14} />
      {meta.label}
    </span>
  );
}

function BookingCard({
  booking: b,
  today,
  onConfirm,
  onMessage,
}: {
  booking: Booking;
  today: string;
  onConfirm: () => void;
  onMessage: () => void;
}) {
  const bookings = useBookings();
  const products = useAllProducts();
  const inv = useInventory();
  const [rescheduling, setRescheduling] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const byKey = useMemo(() => new Map(products.map((p) => [p.sku, p])), [products]);
  const [weekday, day, month] = formatDayShort(b.date).split(" ");
  const active = b.status === "requested" || b.status === "confirmed" || b.status === "rescheduled";
  const received = istDateTime(b.createdAt);
  const local = b.mode === "video" && b.clientZone ? localEquivalent(b.date, b.time, b.clientZone) : null;

  return (
    <article
      className={cn("border border-linen bg-white", b.status === "requested" && "border-l-[3px] border-l-champagne")}
      aria-label={`${b.name}, ${formatDayLong(b.date)}, ${formatTime12(b.time)}`}
    >
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
        <div className="flex shrink-0 items-baseline gap-3 sm:w-[4.5rem] sm:flex-col sm:items-center sm:gap-0 sm:text-center">
          <p className="text-[0.8125rem] font-semibold text-stone">{weekday}</p>
          <p className="font-serif text-[2.6rem] leading-none text-obsidian lining-nums">{day}</p>
          <p className="text-[0.8125rem] font-semibold text-stone">{month}</p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="font-sans text-[1.0625rem] font-semibold text-obsidian">{b.name}</h3>
            <StatusPill status={b.status} />
            {b.sample ? <Tag>Sample</Tag> : <Tag tone="gold">From the storefront</Tag>}
          </div>

          <ul className="mt-3 space-y-1.5 text-[0.9375rem] text-ink">
            <li className="flex items-start gap-2.5">
              {b.mode === "showroom" ? <IconStore size={18} className="mt-0.5 shrink-0 text-champagne-deep" /> : <IconVideo size={18} className="mt-0.5 shrink-0 text-champagne-deep" />}
              <span>
                {b.mode === "showroom" ? "In the showroom" : "WhatsApp video call"} at{" "}
                <span className="font-semibold">{formatTime12(b.time)} IST</span>
                <span className="text-stone">, {relativeDay(b.date, today)}</span>
                {local ? (
                  <span className="block text-[0.875rem] text-stone">
                    {local.time}
                    {local.dayLabel ? ` (${local.dayLabel})` : ""} for the client in {zoneLabel(b.clientZone)}
                  </span>
                ) : null}
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <IconPhone size={18} className="shrink-0 text-champagne-deep" />
              <span className="num">{b.phone}</span>
              <span className="text-stone">for {b.occasion.toLowerCase()}</span>
            </li>
          </ul>

          {b.skus.length ? (
            <div className="mt-4">
              <p className="text-[0.8125rem] font-semibold text-stone">Pieces to have ready</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {b.skus.map((sku) => {
                  const p = byKey.get(sku);
                  const held = inv.records[sku]?.reservedBy === b.id;
                  return (
                    <li
                      key={sku}
                      className="inline-flex items-center gap-2 border border-linen bg-ivory px-2.5 py-1.5 text-[0.8125rem]"
                    >
                      <IconGem size={14} className="text-champagne-deep" />
                      <span className="num font-semibold text-ink">{sku}</span>
                      {p ? <span className="text-stone">{p.name}</span> : null}
                      {held ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-reserved">
                          <span aria-hidden="true" className="size-2 rounded-full bg-reserved" />
                          Held
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="mt-4 text-[0.875rem] text-stone">No pieces attached. The client will browse on the day.</p>
          )}

          {b.notes ? <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink">{b.notes}</p> : null}

          <details className="mt-4 text-[0.8125rem]">
            <summary className="cursor-pointer font-semibold text-champagne-deep">
              History, reference {b.ref}
            </summary>
            <ol className="mt-3 space-y-1.5 border-l border-linen pl-3">
              {b.history.map((h, i) => {
                const at = istDateTime(h.at);
                return (
                  <li key={`${h.at}-${i}`} className="leading-snug">
                    <span className="text-ink">{h.text}</span>
                    <span className="block text-[0.75rem] text-stone">
                      {formatDayShort(at.date)}, {formatTime12(at.time)}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-stone">
              Received {formatDayShort(received.date)}, {formatTime12(received.time)}
            </p>
          </details>
        </div>

        {active ? (
          <div className="flex shrink-0 flex-row flex-wrap items-start gap-2 sm:w-44 sm:flex-col">
            {b.status === "requested" ? (
              <button type="button" className="btn btn-ink btn-sm w-full" onClick={onConfirm}>
                Confirm viewing
              </button>
            ) : (
              <button type="button" className="btn btn-line btn-sm w-full" onClick={onMessage}>
                <IconWhatsApp size={16} />
                Message client
              </button>
            )}
            <button
              type="button"
              className="btn btn-line btn-sm w-full"
              aria-expanded={rescheduling}
              onClick={() => {
                setRescheduling((v) => !v);
                setCancelling(false);
              }}
            >
              Reschedule
            </button>
            {b.status !== "requested" ? (
              <button
                type="button"
                className="btn btn-line btn-sm w-full"
                onClick={() => setBookingStatus(b.id, "completed", "Viewing completed")}
              >
                Mark completed
              </button>
            ) : null}
            {cancelling ? (
              <div className="w-full border border-linen bg-ivory p-3 text-[0.8125rem]">
                <p className="text-ink">Cancel this viewing? Held pieces go back on display.</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm min-h-9 flex-1 border-oxblood bg-oxblood px-3 py-1.5 text-ivory hover:bg-[#561d23]"
                    onClick={() => setBookingStatus(b.id, "cancelled", "Cancelled by the showroom")}
                  >
                    Cancel it
                  </button>
                  <button type="button" className="btn btn-line btn-sm min-h-9 flex-1 px-3 py-1.5" onClick={() => setCancelling(false)}>
                    Keep
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="w-full px-1 py-2 text-left text-[0.8125rem] font-semibold text-oxblood underline underline-offset-4"
                onClick={() => {
                  setCancelling(true);
                  setRescheduling(false);
                }}
              >
                Cancel viewing
              </button>
            )}
          </div>
        ) : null}
      </div>

      {rescheduling ? (
        <ReschedulePanel booking={b} bookings={bookings} onDone={() => setRescheduling(false)} />
      ) : null}
    </article>
  );
}

function ReschedulePanel({ booking: b, bookings, onDone }: { booking: Booking; bookings: Booking[]; onDone: () => void }) {
  const dates = useMemo(() => {
    const list = bookableDates(42).filter((d) => isDayBookable(d, b.mode));
    if (!list.includes(b.date)) list.unshift(b.date);
    return list;
  }, [b.mode, b.date]);
  const [date, setDate] = useState(b.date);
  const [time, setTime] = useState(b.time);

  const slots = slotsFor(b.mode);
  const taken = (slot: string) => isSlotTaken(bookings, b.mode, date, slot, b.id);
  const unchanged = date === b.date && time === b.time;
  const local = b.mode === "video" && b.clientZone && time ? localEquivalent(date, time, b.clientZone) : null;

  return (
    <div className="border-t border-linen bg-ivory px-5 py-5 sm:px-6">
      <div className="grid gap-5 lg:grid-cols-[14rem_1fr]">
        <div>
          <label htmlFor={`rs-date-${b.id}`} className="field-label mb-1.5">
            New day
          </label>
          <select
            id={`rs-date-${b.id}`}
            className="field-boxed h-11"
            value={date}
            onChange={(e) => {
              const next = e.target.value;
              setDate(next);
              if (time && isSlotTaken(bookings, b.mode, next, time, b.id)) setTime("");
            }}
          >
            {dates.map((d) => (
              <option key={d} value={d}>
                {formatDayLong(d)}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="field-label mb-1.5">New time, India Standard Time</legend>
          <div className="flex flex-wrap gap-2">
            {slots.map((slot) => {
              const full = taken(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={full}
                  aria-pressed={time === slot}
                  onClick={() => setTime(slot)}
                  className={cn("chip min-h-9 px-3.5 text-[0.8125rem]", full && "line-through opacity-40")}
                  title={full ? "Another viewing already has this slot" : undefined}
                >
                  {formatTime12(slot)}
                </button>
              );
            })}
          </div>
          {local ? (
            <p className="mt-2 text-[0.8125rem] text-stone">
              {local.time}
              {local.dayLabel ? ` (${local.dayLabel})` : ""} for the client in {zoneLabel(b.clientZone)}
            </p>
          ) : null}
        </fieldset>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-ink btn-sm"
          disabled={!time || unchanged}
          onClick={() => {
            rescheduleBooking(b.id, date, time);
            onDone();
          }}
        >
          Save new time
        </button>
        <button type="button" className="btn btn-line btn-sm" onClick={onDone}>
          Close
        </button>
      </div>
    </div>
  );
}

function ConfirmViewing({ booking, onClose }: { booking: Booking | undefined; onClose: () => void }) {
  const [phase, setPhase] = useState<"confirm" | "message">("confirm");
  const [hold, setHold] = useState(true);
  const open = Boolean(booking);

  return (
    <Sheet open={open} onClose={onClose} label="Confirm viewing" side="center" panelClassName="max-w-xl">
      {booking ? (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-linen px-6 py-5">
            <div>
              <h2 className="font-serif text-[1.75rem] leading-tight text-obsidian">
                {phase === "confirm" ? "Confirm this viewing" : "Viewing confirmed"}
              </h2>
              <p className="mt-1 text-[0.875rem] text-stone">
                {booking.name}, {formatDayLong(booking.date)}, {formatTime12(booking.time)} IST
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

          <div className="overflow-y-auto px-6 py-5">
            {phase === "confirm" ? (
              <>
                <p className="text-[0.9375rem] leading-relaxed text-ink">
                  {booking.mode === "showroom"
                    ? "The client is expected at the Pretoria Street showroom."
                    : `You will call the client on WhatsApp video${booking.clientZone ? `, who is in ${zoneLabel(booking.clientZone)}` : ""}.`}
                </p>
                {booking.skus.length ? (
                  <label className="mt-5 flex items-start gap-3 border border-linen bg-white p-4">
                    <input
                      type="checkbox"
                      checked={hold}
                      onChange={(e) => setHold(e.target.checked)}
                      className="mt-1 size-4 accent-obsidian"
                    />
                    <span>
                      <span className="block text-[0.9375rem] font-semibold text-obsidian">
                        Hold the {pluralise(booking.skus.length, "attached piece")} for this viewing
                      </span>
                      <span className="mt-1 block text-[0.8125rem] leading-snug text-stone">
                        They show as Reserved for Viewing in the inventory until the viewing is completed or cancelled.
                      </span>
                    </span>
                  </label>
                ) : null}
              </>
            ) : (
              <>
                <p className="mb-4 text-[0.9375rem] leading-relaxed text-ink">
                  The viewing is on the books. Send the client their confirmation on WhatsApp.
                </p>
                <WhatsAppComposer
                  to={`${booking.name}, ${booking.phone}`}
                  initialText={bookingConfirmationText(booking)}
                  phone={clientWaNumber(booking.phone, booking.sample)}
                />
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-linen bg-ivory px-6 py-4">
            {phase === "confirm" ? (
              <>
                <button type="button" className="btn btn-line btn-sm" onClick={onClose}>
                  Not yet
                </button>
                <button
                  type="button"
                  className="btn btn-ink btn-sm"
                  onClick={() => {
                    confirmBooking(booking.id, hold && booking.skus.length > 0);
                    setPhase("message");
                  }}
                >
                  Confirm viewing
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-ink btn-sm" onClick={onClose}>
                Done
              </button>
            )}
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
