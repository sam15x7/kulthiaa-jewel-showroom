import { z } from "zod";
import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { removeFile } from "@/server/storage";
import { applyProductPatch, diffRecords } from "@/server/products";
import { publishCatalogChange } from "@/server/revalidate";
import { productPatch } from "@/server/schemas";

type P = { id: string };

export const GET = route<undefined, P>({ role: "SALON_STAFF" }, async ({ params, store }) => {
  const p = await store.getProductById(params.id);
  if (!p) throw new ApiError(404, "That piece no longer exists.", "not_found");
  return { product: p };
});

/** Edit a piece. Directors only: staff change status and notes through /status, and can never touch the price. */
export const PATCH = route<z.ZodType<z.infer<typeof productPatch> & { archived?: boolean }>, P>(
  { role: "DIRECTOR", body: productPatch.extend({ archived: z.boolean().optional() }).strict() },
  async ({ params, body, store, audit }) => {
    const cur = await store.getProductById(params.id);
    if (!cur) throw new ApiError(404, "That piece no longer exists.", "not_found");
    const next = await store.saveProduct(await applyProductPatch(store, cur, body));
    const d = diffRecords(cur as never, next as never);
    const action = body.archived === true ? "product.archive" : body.price !== undefined && body.price !== cur.price ? "product.price" : "product.update";
    await audit(action, "product", cur.sku, d.before, d.after);
    publishCatalogChange({ slug: next.slug, collections: [...new Set([...(cur.collections ?? []), ...(next.collections ?? [])])] });
    return { product: next };
  },
);

export const DELETE = route<undefined, P>({ role: "DIRECTOR" }, async ({ params, store, audit }) => {
  const cur = await store.getProductById(params.id);
  if (!cur) throw new ApiError(404, "That piece no longer exists.", "not_found");
  await store.deleteProduct(cur.id);
  for (const img of cur.images) if (img.key) await removeFile(img.key, img.src);
  if (cur.certificate) await removeFile(cur.certificate.key);
  await audit("product.delete", "product", cur.sku, { sku: cur.sku, name: cur.name, price: cur.price, status: cur.status }, null);
  publishCatalogChange({ slug: cur.slug, collections: cur.collections });
  return { deleted: true };
});
