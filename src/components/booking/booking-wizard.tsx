"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { BookingIntent } from "@/components/booking/booking-provider";
import { IconCalendar, IconCheck, IconClose, IconPlus, IconStore, IconVideo, IconWhatsApp } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { useCatalog } from "@/components/catalog/catalog-context";
import { bookableDates, isDayBookable, isSlotTaken, slotsFor } from "@/lib/booking-rules";
import { cn, formatINR } from "@/lib/format";
import { shortlistStore } from "@/lib/shortlist";
import { SITE, VIEWING_HOURS } from "@/lib/site";
import {
  CLIENT_ZONES,
  formatDayLong,
  formatDayShort,
  formatTime12,
  istToInstant,
  localEquivalent,
  monthLabel,
  zoneLabel,
} from "@/lib/time";
import type { Booking, BookingMode, Occasion, Product } from "@/lib/types";
import { bookingRequestText, waLink } from "@/lib/whatsapp";

const STEP_TITLES = ["How would you like to view?", "Choose a day and time", "Which pieces should we have ready?", "Who should we expect?"];
const OCCASIONS: Occasion[] = ["Bridal", "Anniversary", "Investment", "Other"];

function detectZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === "Asia/Calcutta") return "Asia/Kolkata";
    if (CLIENT_ZONES.some((z) => z.id === tz)) return tz;
  } catch {
    /* fall through */
  }
  return "Europe/London";
}

function buildIcs(b: Booking): string {
  const start = istToInstant(b.date, b.time);
  const end = new Date(start.getTime() + 60 * 60_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const where =
    b.mode === "showroom"
      ? `${SITE.address.line1}, ${SITE.address.line2}, ${SITE.address.city} ${SITE.address.pin}`
      : "WhatsApp video call";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kulthiaa Jewel concept//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${b.id}@kulthiaa-concept`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    "SUMMARY:Private viewing at Kulthiaa Jewel",
    `LOCATION:${where}`,
    `DESCRIPTION:Reference ${b.ref}. ${b.skus.length ? `Pieces: ${b.skus.join(", ")}.` : ""}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function downloadIcs(b: Booking) {
  const blob = new Blob([buildIcs(b)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kulthiaa-viewing-${b.ref}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BookingWizard({ intent, onClose }: { intent: BookingIntent; onClose: () => void }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const allProducts = useCatalog();
  const byKey = useMemo(() => new Map(allProducts.map((p) => [p.sku, p])), [allProducts]);

  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<BookingMode>(intent.mode ?? "showroom");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [zone, setZone] = useState<string>(detectZone);
  const [skus, setSkus] = useState<string[]>(() =>
    Array.from(new Set([...(intent.skus ?? []), ...shortlistStore.getSnapshot()])),
  );
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [occasion, setOccasion] = useState<Occasion>(intent.occasion ?? "Bridal");
  const [notes, setNotes] = useState("");
  const [touchedDetails, setTouchedDetails] = useState(false);
  const [created, setCreated] = useState<Booking | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const dates = useMemo(() => bookableDates(35), []);

  useEffect(() => {
    let live = true;
    fetch("/api/bookings/slots", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { slots: [] }))
      .then((j: { slots: Array<Pick<Booking, "mode" | "date" | "time">> }) => {
        if (live) setBookings(j.slots.map((x, i) => ({ ...x, id: `slot-${i}`, status: "requested" }) as Booking));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const slots = slotsFor(mode);
  const detailsValid = name.trim().length >= 2 && phone.replace(/\D/g, "").length >= 8;
  const canContinue = step === 1 ? Boolean(date && time) : step === 3 ? detailsValid : true;

  const selected = skus.map((s) => byKey.get(s)).filter((p): p is Product => Boolean(p));
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allProducts
      .filter((p) => !skus.includes(p.sku) && (p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [allProducts, query, skus]);

  function chooseMode(next: BookingMode) {
    setMode(next);
    setTime(null);
    if (date && !isDayBookable(date, next)) setDate(null);
  }

  function chooseDate(d: string) {
    setDate(d);
    if (time && isSlotTaken(bookings, mode, d, time)) setTime(null);
  }

  function next() {
    if (!canContinue) return;
    setStep((s) => Math.min(3, s + 1));
  }

  async function submit() {
    setTouchedDetails(true);
    if (!detailsValid || !date || !time || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          date,
          time,
          clientZone: mode === "video" ? zone : undefined,
          skus,
          name: name.trim(),
          phone: phone.trim(),
          occasion,
          notes: notes.trim() || undefined,
          website: honeypot,
        }),
      });
      const data = (await res.json()) as { ref?: string; error?: string; code?: string };
      if (!res.ok || !data.ref) {
        if (data.code === "slot_taken") {
          setStep(1);
          setTime(null);
        }
        setFormError(data.error ?? "We could not send your request. Please try again, or call us.");
        return;
      }
      const at = new Date().toISOString();
      setCreated({ id: data.ref, ref: data.ref, createdAt: at, mode, date, time, clientZone: mode === "video" ? zone : undefined, skus, name: name.trim(), phone: phone.trim(), occasion, notes: notes.trim() || undefined, status: "requested", history: [] });
      setStep(4);
    } catch {
      setFormError("We could not reach the showroom just now. Please try again, or call +91 98301 17725.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-linen px-6 pb-4 pt-5">
        <div>
          <p className="eyebrow">Private viewing</p>
          <p className="mt-0.5 font-serif text-[1.35rem] leading-tight text-obsidian">
            {step < 4 ? `Step ${step + 1} of 4` : "Confirmed request"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking"
          className="-mr-2 flex size-11 items-center justify-center text-obsidian hover:text-champagne-deep"
        >
          <IconClose />
        </button>
      </header>
      <div className="h-0.5 bg-linen" aria-hidden="true">
        <div
          className="h-full bg-champagne transition-[width] duration-500 ease-silk"
          style={{ width: `${((step > 3 ? 4 : step + 1) / 4) * 100}%` }}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
        {step < 4 ? (
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="font-serif text-[2rem] font-light leading-[1.1] text-obsidian outline-none sm:text-[2.35rem]"
          >
            {STEP_TITLES[step]}
          </h2>
        ) : null}

        {/* Step 0: mode */}
        {step === 0 ? (
          <div role="radiogroup" aria-label="Viewing format" className="mt-8 grid gap-4">
            <ModeCard
              active={mode === "showroom"}
              onSelect={() => chooseMode("showroom")}
              icon={<IconStore size={28} />}
              title="At the Pretoria Street showroom"
              body={`A private room at ${SITE.address.line1}, ${SITE.address.line2}. Pieces are brought out for you, ${VIEWING_HOURS.summary}.`}
            />
            <ModeCard
              active={mode === "video"}
              onSelect={() => chooseMode("video")}
              icon={<IconVideo size={28} />}
              title="On a WhatsApp video call"
              body="For clients abroad or out of town. We show the pieces live and answer questions as we go. Times are shown on your clock."
            />
          </div>
        ) : null}

        {/* Step 1: date and time */}
        {step === 1 ? (
          <div className="mt-8">
            <div className="flex items-baseline justify-between">
              <h3 className="font-serif text-xl text-obsidian">{monthLabel(date ?? dates[0])}</h3>
              <p className="text-[0.8125rem] text-stone">
                {mode === "showroom" ? "Showroom viewings run Monday to Saturday." : "Video calls run every day."}
              </p>
            </div>
            <div
              role="group"
              aria-label="Choose a day"
              className="no-scrollbar -mx-6 mt-4 flex snap-x gap-2 overflow-x-auto px-6 pb-3"
            >
              {dates.map((d) => {
                const ok = isDayBookable(d, mode);
                const [wd, dayNum, mon] = formatDayShort(d).split(" ");
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={!ok}
                    aria-pressed={date === d}
                    aria-label={`${formatDayLong(d)}${ok ? "" : ", not available"}`}
                    onClick={() => chooseDate(d)}
                    className={cn(
                      "flex min-w-[4.5rem] snap-start flex-col items-center border px-2 py-3 transition-colors",
                      date === d
                        ? "border-obsidian bg-obsidian text-ivory"
                        : "border-linen hover:border-champagne-deep",
                      !ok && "opacity-35 hover:border-linen",
                    )}
                  >
                    <span className="text-xs font-medium opacity-80">{wd}</span>
                    <span className="num font-serif text-[1.7rem] leading-none">{dayNum}</span>
                    <span className="text-xs opacity-80">{mon}</span>
                  </button>
                );
              })}
            </div>

            {mode === "video" ? (
              <div className="mt-6 max-w-xs">
                <label htmlFor="zone" className="field-label">
                  Where are you joining from?
                </label>
                <select id="zone" value={zone} onChange={(e) => setZone(e.target.value)} className="field-boxed mt-1.5">
                  {CLIENT_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="mt-8">
              <h3 className="font-serif text-xl text-obsidian">
                {date ? formatDayLong(date) : "Pick a day to see times"}
              </h3>
              {date ? (
                <div role="group" aria-label="Choose a time" className="mt-4 grid grid-cols-3 gap-2">
                  {slots.map((t) => {
                    const taken = isSlotTaken(bookings, mode, date, t);
                    const local = mode === "video" ? localEquivalent(date, t, zone) : null;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={taken}
                        aria-pressed={time === t}
                        onClick={() => setTime(t)}
                        className={cn(
                          "flex min-h-[3.6rem] flex-col items-center justify-center border px-2 py-2 text-center transition-colors",
                          time === t ? "border-obsidian bg-obsidian text-ivory" : "border-linen hover:border-champagne-deep",
                          taken && "opacity-40 hover:border-linen",
                        )}
                      >
                        <span className="num text-[0.95rem] font-medium">{formatTime12(t)}</span>
                        <span className="text-[0.75rem] opacity-80">
                          {taken
                            ? "Taken"
                            : local
                              ? `${local.time} ${zoneLabel(zone) === "India" ? "" : zoneLabel(zone)}${local.dayLabel ? `, ${local.dayLabel}` : ""}`.trim()
                              : "IST"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {mode === "video" && date ? (
                <p className="mt-3 text-[0.8125rem] text-stone">
                  Large times are India Standard Time. The line beneath is the same moment on your clock.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Step 2: pieces */}
        {step === 2 ? (
          <div className="mt-8">
            <p className="max-w-md text-stone">
              Your shortlist and the piece you were viewing are already here. Add any others by SKU. You can also
              leave this empty and tell us the occasion on the next step.
            </p>
            {selected.length ? (
              <ul className="mt-6 divide-y divide-linen border-y border-linen">
                {selected.map((p) => (
                  <li key={p.sku} className="flex items-center gap-4 py-3">
                    <div className="relative size-16 shrink-0 bg-bone">
                      <ProductImage product={p} sizes="64px" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="num text-[0.8125rem] text-stone">{p.sku}</p>
                      <p className="truncate font-serif text-lg leading-tight text-obsidian">{p.name}</p>
                      <p className="price text-[0.95rem] text-obsidian">{formatINR(p.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSkus((s) => s.filter((x) => x !== p.sku))}
                      aria-label={`Remove ${p.sku}`}
                      className="flex size-10 items-center justify-center text-stone hover:text-obsidian"
                    >
                      <IconClose size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-6 border border-dashed border-linen px-4 py-6 text-center text-stone">
                No pieces attached yet.
              </p>
            )}
            <div className="mt-8">
              <label htmlFor="piece-search" className="field-label">
                Add a piece by SKU or name
              </label>
              <input
                id="piece-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="For example N-2557"
                autoComplete="off"
                className="field"
              />
              {suggestions.length ? (
                <ul className="mt-2 border border-linen bg-white">
                  {suggestions.map((p) => (
                    <li key={p.sku}>
                      <button
                        type="button"
                        onClick={() => {
                          setSkus((s) => [...s, p.sku]);
                          setQuery("");
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-bone"
                      >
                        <span>
                          <span className="num text-[0.8125rem] text-stone">{p.sku}</span>
                          <span className="ml-3 font-serif text-lg text-obsidian">{p.name}</span>
                        </span>
                        <IconPlus size={18} className="text-champagne-deep" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : query.trim() ? (
                <p className="mt-2 text-[0.875rem] text-stone">No piece matches “{query.trim()}”.</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Step 3: details */}
        {step === 3 ? (
          <form
            className="mt-8 grid gap-7"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            noValidate
          >
            <div>
              <label htmlFor="client-name" className="field-label">
                Your name
              </label>
              <input
                id="client-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                className="field"
                aria-invalid={touchedDetails && name.trim().length < 2}
              />
              {touchedDetails && name.trim().length < 2 ? (
                <p role="alert" className="mt-1 text-[0.8125rem] text-oxblood">
                  Please enter your name.
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="client-phone" className="field-label">
                WhatsApp number, with country code
              </label>
              <input
                id="client-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 98300 00000"
                className="field"
                aria-invalid={touchedDetails && phone.replace(/\D/g, "").length < 8}
              />
              {touchedDetails && phone.replace(/\D/g, "").length < 8 ? (
                <p role="alert" className="mt-1 text-[0.8125rem] text-oxblood">
                  Please enter a number we can reach on WhatsApp.
                </p>
              ) : null}
            </div>
            <fieldset>
              <legend className="field-label">Occasion</legend>
              <div role="radiogroup" aria-label="Occasion" className="mt-2 flex flex-wrap gap-2">
                {OCCASIONS.map((o) => (
                  <button
                    key={o}
                    type="button"
                    role="radio"
                    aria-checked={occasion === o}
                    onClick={() => setOccasion(o)}
                    className="chip"
                  >
                    {o}
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="client-notes" className="field-label">
                Anything we should know? <span className="font-normal text-stone">Optional</span>
              </label>
              <textarea
                id="client-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="field resize-none"
                placeholder="Wedding date, budget range, who is coming with you"
              />
            </div>
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Website
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
              </label>
            </div>
            {formError ? (
              <p role="alert" className="border border-oxblood/40 px-4 py-3 text-[0.875rem] text-oxblood">
                {formError}
              </p>
            ) : null}
            <button type="submit" className="sr-only">
              Request viewing
            </button>
          </form>
        ) : null}

        {/* Step 4: confirmation */}
        {step === 4 && created ? (
          <div>
            <div className="flex size-14 items-center justify-center border border-champagne text-champagne-deep">
              <IconCheck size={26} />
            </div>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="mt-6 font-serif text-[2.35rem] font-light leading-[1.05] text-obsidian outline-none"
            >
              Request received
            </h2>
            <p className="mt-3 max-w-md text-stone">
              The showroom will confirm your time with you on WhatsApp. Your reference is{" "}
              <strong className="num font-medium text-obsidian">{created.ref}</strong>.
            </p>

            <dl className="mt-8 divide-y divide-linen border-y border-linen text-[0.9375rem]">
              <Row label="Format">
                {created.mode === "showroom" ? "At the Pretoria Street showroom" : "WhatsApp video call"}
              </Row>
              <Row label="When">
                {formatDayLong(created.date)}, {formatTime12(created.time)} IST
                {created.mode === "video" && created.clientZone ? (
                  <span className="block text-stone">
                    {localEquivalent(created.date, created.time, created.clientZone).time} in{" "}
                    {zoneLabel(created.clientZone)}
                  </span>
                ) : null}
              </Row>
              <Row label="Pieces">{created.skus.length ? created.skus.join(", ") : "To be chosen with you"}</Row>
              <Row label="Occasion">{created.occasion}</Row>
            </dl>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <a href={waLink(bookingRequestText(created))} target="_blank" rel="noopener noreferrer" className="btn btn-ink">
                <IconWhatsApp size={20} /> Send details on WhatsApp
              </a>
              <button type="button" onClick={() => downloadIcs(created)} className="btn btn-line">
                <IconCalendar size={20} /> Add to calendar
              </button>
            </div>

            <p className="mt-8 border-l-2 border-champagne bg-bone px-4 py-3 text-[0.875rem] text-stone">
              Your request has reached our concierge. We will confirm the time with you on WhatsApp, usually within a few hours during showroom hours.
            </p>
          </div>
        ) : null}
      </div>

      <footer className="border-t border-obsidian/10 bg-alabaster px-6 py-4">
        {step < 4 && step >= 1 && (date || time) ? (
          <p className="mb-3 text-[0.8125rem] text-stone">
            {mode === "showroom" ? "At the showroom" : "On WhatsApp video"}
            {date ? `, ${formatDayShort(date)}` : ""}
            {time ? `, ${formatTime12(time)} IST` : ""}
            {skus.length ? `, ${skus.length} ${skus.length === 1 ? "piece" : "pieces"} attached` : ""}
          </p>
        ) : null}
        {step < 4 ? (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))}
              className="btn btn-line"
            >
              {step === 0 ? "Cancel" : "Back"}
            </button>
            {step < 3 ? (
              <button type="button" onClick={next} disabled={!canContinue} className="btn btn-ink min-w-40">
                Continue
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={submitting} className="btn btn-ink min-w-40">
                Request viewing
              </button>
            )}
          </div>
        ) : (
          <button type="button" onClick={onClose} className="btn btn-ink w-full">
            Done
          </button>
        )}
      </footer>
    </div>
  );
}

function ModeCard({
  active,
  onSelect,
  icon,
  title,
  body,
}: {
  active: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cn(
        "relative flex gap-5 border p-6 text-left transition-colors",
        active ? "border-obsidian bg-bone" : "border-linen hover:border-champagne-deep",
      )}
    >
      <span className="mt-0.5 text-champagne-deep">{icon}</span>
      <span>
        <span className="block font-serif text-[1.45rem] leading-tight text-obsidian">{title}</span>
        <span className="mt-1.5 block text-[0.9375rem] leading-relaxed text-stone">{body}</span>
      </span>
      {active ? (
        <span className="absolute right-4 top-4 flex size-6 items-center justify-center bg-obsidian text-ivory">
          <IconCheck size={14} />
        </span>
      ) : null}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-4 py-3">
      <dt className="text-stone">{label}</dt>
      <dd className="text-obsidian">{children}</dd>
    </div>
  );
}
