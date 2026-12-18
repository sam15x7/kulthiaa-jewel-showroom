import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { isDayBookable, isSlotTaken, slotsFor } from "@/lib/booking-rules";
import { formatDayShort, formatTime12 } from "@/lib/time";
import type { Booking, BookingStatus } from "@/lib/types";
import { releaseForBooking, reserveForBooking } from "@/server/products";
import { publishCatalogChange } from "@/server/revalidate";
import { bookingPatch } from "@/server/schemas";

const withEvent = (b: Booking, patch: Partial<Booking>, text: string): Booking => ({ ...b, ...patch, history: [...b.history, { at: new Date().toISOString(), text }] });

export const PATCH = route<typeof bookingPatch, { id: string }>({ role: "SALON_STAFF", body: bookingPatch }, async ({ params, body, store, audit }) => {
  const cur = await store.getBooking(params.id);
  if (!cur) throw new ApiError(404, "That booking no longer exists.", "not_found");
  let next: Booking;
  if (body.action === "confirm") {
    next = withEvent(cur, { status: "confirmed" }, body.holdPieces && cur.skus.length ? "Confirmed, attached pieces held for the viewing" : "Confirmed");
    if (body.holdPieces && cur.skus.length) await reserveForBooking(store, cur.skus, cur.id);
  } else if (body.action === "reschedule") {
    if (!body.date || !body.time) throw new ApiError(400, "Choose a new day and time.", "invalid");
    if (!isDayBookable(body.date, cur.mode) || !slotsFor(cur.mode).includes(body.time)) throw new ApiError(400, "That slot is not available.", "invalid");
    if (isSlotTaken(await store.listBookings(), cur.mode, body.date, body.time, cur.id)) throw new ApiError(409, "That slot is already taken.", "slot_taken");
    next = withEvent(cur, { status: "rescheduled", date: body.date, time: body.time }, `Rescheduled to ${formatDayShort(body.date)}, ${formatTime12(body.time)} IST (was ${formatDayShort(cur.date)}, ${formatTime12(cur.time)})`);
  } else {
    const status: BookingStatus = body.action === "complete" ? "completed" : "cancelled";
    next = withEvent(cur, { status }, status === "completed" ? "Viewing completed" : "Cancelled");
    await releaseForBooking(store, cur.id);
  }
  await store.saveBooking(next);
  await audit(`booking.${body.action}`, "booking", cur.ref, { status: cur.status, date: cur.date, time: cur.time }, { status: next.status, date: next.date, time: next.time });
  if (body.action !== "reschedule") publishCatalogChange({});
  return { booking: next };
});
