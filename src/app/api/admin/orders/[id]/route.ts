import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { orderPatch } from "@/server/schemas";

export const PATCH = route<typeof orderPatch, { id: string }>({ role: "SALON_STAFF", body: orderPatch }, async ({ params, body, store, audit }) => {
  const cur = (await store.listOrders()).find((o) => o.id === params.id);
  if (!cur) throw new ApiError(404, "That order no longer exists.", "not_found");
  const next = { ...cur, stage: body.stage, log: [...cur.log, { at: new Date().toISOString(), text: body.note ?? (cur.stage === body.stage ? "Update noted" : `Moved to ${body.stage}`) }] };
  await store.saveOrder(next);
  await audit("order.stage", "order", cur.ref, { stage: cur.stage }, { stage: next.stage });
  return { order: next };
});
