import { route } from "@/server/api";
import { makeId } from "@/lib/booking-rules";
import { orderInput } from "@/server/schemas";
import type { KarigarOrder } from "@/lib/types";

export const GET = route({ role: "SALON_STAFF" }, async ({ store }) => ({ orders: await store.listOrders() }));

export const POST = route({ role: "SALON_STAFF", body: orderInput }, async ({ body, store, audit }) => {
  const existing = await store.listOrders();
  const n = Math.max(2400, ...existing.map((o) => Number(o.ref.replace(/\D/g, "")) || 0)) + 1;
  const order: KarigarOrder = { ...body, id: makeId(), ref: `BO-${n}`, stage: "Design Approved", log: [{ at: new Date().toISOString(), text: "Order created, design approved" }] };
  await store.saveOrder(order);
  await audit("order.create", "order", order.ref, null, { client: order.client, piece: order.piece });
  return { order };
});
