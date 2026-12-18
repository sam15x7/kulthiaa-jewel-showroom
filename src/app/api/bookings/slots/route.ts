import { route } from "@/server/api";

const ACTIVE = new Set(["requested", "confirmed", "rescheduled"]);

/** Public: which slots are already taken, with no names or contact details, so the picker can grey them out. */
export const GET = route({}, async ({ store }) => ({
  slots: (await store.listBookings()).filter((b) => ACTIVE.has(b.status)).map((b) => ({ mode: b.mode, date: b.date, time: b.time })),
}));
