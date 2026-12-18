import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { publishCatalogChange } from "@/server/revalidate";
import { statusPatch } from "@/server/schemas";
import type { InventoryStatus } from "@/lib/types";

/** In Vault, On Display, Reserved for Viewing, Sold. Open to Salon staff as well as Directors. */
export const PATCH = route<typeof statusPatch, { id: string }>({ role: "SALON_STAFF", body: statusPatch }, async ({ params, body, store, audit, auth }) => {
  const cur = await store.getProductById(params.id);
  if (!cur) throw new ApiError(404, "That piece no longer exists.", "not_found");
  if (body.status === "Sold" && auth!.user.role !== "DIRECTOR") throw new ApiError(403, "Only a Director can mark a piece as Sold.", "forbidden");
  const next = await store.saveProduct({
    ...cur,
    status: body.status as InventoryStatus,
    statusTouched: true,
    hold: body.status === "Reserved for Viewing" ? cur.hold : undefined,
    notes: body.notes ?? cur.notes,
    updatedAt: new Date().toISOString(),
  });
  await audit("product.status", "product", cur.sku, { status: cur.status }, { status: next.status });
  publishCatalogChange({ slug: next.slug, collections: next.collections });
  return { product: next };
});
