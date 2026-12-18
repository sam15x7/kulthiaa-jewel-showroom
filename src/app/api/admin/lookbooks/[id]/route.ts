import { route } from "@/server/api";
import { ApiError } from "@/server/auth";

export const DELETE = route<undefined, { id: string }>({ role: "SALON_STAFF" }, async ({ params, store, audit }) => {
  const lb = (await store.listLookbooks()).find((l) => l.id === params.id);
  if (!lb) throw new ApiError(404, "That lookbook no longer exists.", "not_found");
  await store.updateLookbook(lb.id, { revokedAt: new Date().toISOString() });
  await audit("lookbook.revoke", "lookbook", lb.id, { client: lb.clientName }, { revoked: true });
  return { revoked: true };
});
