import { NextResponse } from "next/server";
import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { notifyBooking } from "@/server/notify";
import { LIMITS, rateLimit } from "@/server/ratelimit";
import { bookingInput } from "@/server/schemas";
import { isDayBookable, isSlotTaken, makeId, makeRef, slotsFor } from "@/lib/booking-rules";
import { addDaysISO, istTodayISO } from "@/lib/time";
import type { Booking } from "@/lib/types";

/**
 * Public: a Private Viewing request from the storefront. Rate limited per IP (5 an hour), guarded by a hidden honeypot
 * field, validated against the real slot rules, stored, and announced to the concierge by email.
 */
export const POST = route({ body: bookingInput }, async ({ body, store, ipHash, audit }) => {
  const limit = await rateLimit(`booking:${ipHash}`, LIMITS.booking.limit, LIMITS.booking.windowMs);
  if (!limit.ok) throw new ApiError(429, "Several requests have come from this connection. Please call us on +91 98301 17725.", "rate_limited", { retryAfterS: limit.retryAfterS });
  if (body.website) return { ref: makeRef(), ok: true }; // honeypot: look successful, store nothing

  const today = istTodayISO();
  if (body.date <= today || body.date > addDaysISO(today, 90)) throw new ApiError(400, "Choose a day from tomorrow, within the next three months.", "invalid");
  if (!isDayBookable(body.date, body.mode)) throw new ApiError(400, "The showroom is closed that day. Choose Monday to Saturday.", "invalid");
  if (!slotsFor(body.mode).includes(body.time)) throw new ApiError(400, "Choose one of the listed times.", "invalid");
  const bookings = await store.listBookings();
  if (isSlotTaken(bookings, body.mode, body.date, body.time)) throw new ApiError(409, "That time was just taken. Please choose another.", "slot_taken");

  const products = await store.listProducts();
  const skus = [...new Set(body.skus)].filter((s) => products.some((p) => p.sku === s && p.published && !p.archived));
  const at = new Date().toISOString();
  const { website, ...rest } = body;
  void website;
  const booking: Booking = { ...rest, skus, id: makeId(), ref: makeRef(), createdAt: at, status: "requested", history: [{ at, text: "Request received from the storefront" }] };
  await store.saveBooking(booking);
  await audit("booking.create", "booking", booking.ref, null, { mode: booking.mode, date: booking.date, time: booking.time, pieces: skus.length });
  const mail = await notifyBooking(booking, skus);
  return NextResponse.json({ ref: booking.ref, ok: true, emailed: mail.sent }, { status: 201 });
});
