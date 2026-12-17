import { releaseForBooking, reserveForBooking } from "./inventory";
import { createPersistedStore, usePersisted } from "./persisted-store";
import { PRODUCTS } from "./products";
import { VIEWING_HOURS } from "./site";
import { addDaysISO, formatDayShort, formatTime12, istTodayISO, weekdayOf } from "./time";
import type { Booking, BookingMode, BookingStatus, Occasion } from "./types";

const EMPTY: Booking[] = [];

export const bookingsStore = createPersistedStore<Booking[]>({
  key: "kj.bookings",
  version: 1,
  empty: EMPTY,
  seed: seedBookings,
});

export function useBookings(): Booking[] {
  return usePersisted(bookingsStore);
}

/* ---------- Scheduling rules ---------- */

/** How many viewings can share one slot. The private room seats one party; video calls can run two at once. */
export const SLOT_CAPACITY: Record<BookingMode, number> = { showroom: 1, video: 2 };

const ACTIVE: BookingStatus[] = ["requested", "confirmed", "rescheduled"];

export function slotsFor(mode: BookingMode): readonly string[] {
  return mode === "showroom" ? VIEWING_HOURS.showroomSlots : VIEWING_HOURS.videoSlots;
}

export function isDayBookable(dateISO: string, mode: BookingMode): boolean {
  if (mode === "video") return true;
  return (VIEWING_HOURS.showroomDays as readonly number[]).includes(weekdayOf(dateISO));
}

export function slotLoad(bookings: Booking[], mode: BookingMode, date: string, time: string, ignoreId?: string): number {
  return bookings.filter(
    (b) => b.id !== ignoreId && b.mode === mode && b.date === date && b.time === time && ACTIVE.includes(b.status),
  ).length;
}

export function isSlotTaken(bookings: Booking[], mode: BookingMode, date: string, time: string, ignoreId?: string): boolean {
  return slotLoad(bookings, mode, date, time, ignoreId) >= SLOT_CAPACITY[mode];
}

/** The next `count` days a client may book, starting tomorrow (IST). Computed on demand, never during render of a static page. */
export function bookableDates(count = 28, now: number = Date.now()): string[] {
  const today = istTodayISO(now);
  return Array.from({ length: count }, (_, i) => addDaysISO(today, i + 1));
}

/* ---------- Identity ---------- */

const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) crypto.getRandomValues(out);
  else for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
  return out;
}

export function makeRef(): string {
  const bytes = randomBytes(4);
  return `KJ-${Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("")}`;
}

export function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Array.from(randomBytes(12), (b) => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- Mutations ---------- */

export interface NewBooking {
  mode: BookingMode;
  date: string;
  time: string;
  clientZone?: string;
  skus: string[];
  name: string;
  phone: string;
  occasion: Occasion;
  notes?: string;
}

export function createBooking(input: NewBooking): Booking {
  const at = new Date().toISOString();
  const booking: Booking = {
    ...input,
    id: makeId(),
    ref: makeRef(),
    createdAt: at,
    status: "requested",
    history: [{ at, text: "Request received from the storefront" }],
  };
  bookingsStore.set((list) => [booking, ...list]);
  return booking;
}

function patchBooking(id: string, fn: (b: Booking) => Booking) {
  bookingsStore.set((list) => list.map((b) => (b.id === id ? fn(b) : b)));
}

function withEvent(b: Booking, patch: Partial<Booking>, text: string): Booking {
  return { ...b, ...patch, history: [...b.history, { at: new Date().toISOString(), text }] };
}

export function confirmBooking(id: string, holdPieces: boolean) {
  const target = bookingsStore.getSnapshot().find((b) => b.id === id);
  if (!target) return;
  patchBooking(id, (b) =>
    withEvent(
      b,
      { status: "confirmed" },
      holdPieces && b.skus.length ? "Confirmed, attached pieces held for the viewing" : "Confirmed",
    ),
  );
  if (holdPieces && target.skus.length) reserveForBooking(target.skus, id);
}

export function rescheduleBooking(id: string, date: string, time: string) {
  patchBooking(id, (b) =>
    withEvent(
      b,
      { status: "rescheduled", date, time },
      `Rescheduled to ${formatDayShort(date)}, ${formatTime12(time)} IST (was ${formatDayShort(b.date)}, ${formatTime12(b.time)})`,
    ),
  );
}

export function setBookingStatus(id: string, status: BookingStatus, text: string) {
  patchBooking(id, (b) => withEvent(b, { status }, text));
  if (status === "cancelled" || status === "completed") releaseForBooking(id);
}

export function resetBookings() {
  bookingsStore.reset();
}

/* ---------- Seeds (sample data, clearly flagged) ---------- */

/** The first day on or after `date` when this kind of viewing can take place (the showroom is closed on Sundays). */
function onOrAfterOpenDay(date: string, mode: BookingMode): string {
  let d = date;
  while (!isDayBookable(d, mode)) d = addDaysISO(d, 1);
  return d;
}

function seedBookings(): Booking[] {
  const today = istTodayISO();
  const at = (days: number, hour: number) =>
    new Date(Date.parse(`${addDaysISO(today, days)}T${String(hour).padStart(2, "0")}:00:00+05:30`)).toISOString();
  const skuAt = (i: number) => PRODUCTS[i]?.sku;
  const pick = (...idx: number[]) => idx.map(skuAt).filter((s): s is string => Boolean(s));

  const rows: Array<Omit<Booking, "history" | "id" | "ref" | "createdAt" | "sample"> & { created: string }> = [
    {
      mode: "showroom",
      date: onOrAfterOpenDay(addDaysISO(today, 2), "showroom"),
      time: "12:00",
      skus: pick(0, 2),
      name: "Ananya M.",
      phone: "+91 98XXX XXX02",
      occasion: "Bridal",
      notes: "Bringing her mother and aunt. Prefers polki.",
      status: "requested",
      created: at(0, 9),
    },
    {
      mode: "video",
      date: addDaysISO(today, 3),
      time: "20:00",
      clientZone: "Europe/London",
      skus: pick(1),
      name: "Priyanka B.",
      phone: "+44 7XXX XXX341",
      occasion: "Anniversary",
      status: "confirmed",
      created: at(-1, 17),
    },
    {
      mode: "showroom",
      date: onOrAfterOpenDay(addDaysISO(today, 5), "showroom"),
      time: "15:00",
      skus: pick(3, 4, 5),
      name: "Rohan and Meera S.",
      phone: "+91 90XXX XXX17",
      occasion: "Investment",
      status: "requested",
      created: at(0, 11),
    },
    {
      mode: "video",
      date: addDaysISO(today, 6),
      time: "19:00",
      clientZone: "Asia/Dubai",
      skus: pick(6),
      name: "Farhan K.",
      phone: "+971 5X XXX 2210",
      occasion: "Bridal",
      notes: "Choosing for his sister's wedding.",
      status: "rescheduled",
      created: at(-2, 14),
    },
    {
      mode: "showroom",
      date: onOrAfterOpenDay(addDaysISO(today, -3), "showroom"),
      time: "13:00",
      skus: pick(7),
      name: "Debjani C.",
      phone: "+91 97XXX XXX88",
      occasion: "Anniversary",
      status: "completed",
      created: at(-8, 10),
    },
  ];

  return rows.map(({ created, ...row }, i) => ({
    ...row,
    id: `sample-booking-${i + 1}`,
    ref: `KJ-DEMO${i + 1}`,
    createdAt: created,
    sample: true,
    history: [
      { at: created, text: "Request received from the storefront" },
      ...(row.status === "confirmed" || row.status === "completed" ? [{ at: created, text: "Confirmed" }] : []),
      ...(row.status === "rescheduled" ? [{ at: created, text: "Rescheduled at the client's request" }] : []),
      ...(row.status === "completed" ? [{ at: created, text: "Viewing completed" }] : []),
    ],
  }));
}
