import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { publishCatalogChange } from "@/server/revalidate";
import { pricePatch } from "@/server/schemas";

/** Price changes are a Director-only action, recorded with the old and new figure. */
export const PATCH = route<typeof pricePatch, { id: string }>({ role: "DIRECTOR", body: pricePatch }, async ({ params, body, store, audit }) => {
  const cur = await store.getProductById(params.id);
  if (!cur) throw new ApiError(404, "That piece no longer exists.", "not_found");
  const b = cur.specs?.breakup;
  if (b?.subtotal != null && b.gst != null) {
    // A price edit invalidates the published breakup, so drop it rather than show figures that no longer add up.
    delete cur.specs!.breakup;
  }
  const next = await store.saveProduct({ ...cur, price: body.price, updatedAt: new Date().toISOString() });
  await audit("product.price", "product", cur.sku, { price: cur.price }, { price: body.price, reason: body.reason ?? null });
  publishCatalogChange({ slug: next.slug, collections: next.collections });
  return { product: next };
});
