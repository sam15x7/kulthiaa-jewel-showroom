import { route } from "@/server/api";

export const GET = route({ role: "SALON_STAFF" }, async ({ store }) => ({ bookings: await store.listBookings() }));
