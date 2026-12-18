import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { publishCatalogChange } from "@/server/revalidate";
import { imageOrder } from "@/server/schemas";
import { removeFile } from "@/server/storage";

type P = { id: string };

/** Reorder the gallery. The first image becomes the cover. */
export const PATCH = route<typeof imageOrder, P>({ role: "DIRECTOR", body: imageOrder }, async ({ params, body, store, audit }) => {
  const cur = await store.getProductById(params.id);
  if (!cur) throw new ApiError(404, "That piece no longer exists.", "not_found");
  const byKey = new Map(cur.images.map((i) => [i.key ?? i.src, i]));
  const ordered = body.order.map((k) => byKey.get(k)).filter((i): i is NonNullable<typeof i> => Boolean(i));
  if (ordered.length !== cur.images.length) throw new ApiError(400, "That order does not match the current photographs.", "invalid");
  const next = await store.saveProduct({ ...cur, images: ordered, updatedAt: new Date().toISOString() });
  await audit("product.images.reorder", "product", cur.sku, { cover: cur.images[0]?.key ?? cur.images[0]?.src }, { cover: ordered[0]?.key ?? ordered[0]?.src });
  publishCatalogChange({ slug: next.slug, collections: next.collections });
  return { product: next };
});

/** Remove one photograph (?key=...) or the private certificate (?kind=certificate). */
export const DELETE = route<undefined, P>({ role: "DIRECTOR" }, async ({ params, req, store, audit }) => {
  const cur = await store.getProductById(params.id);
  if (!cur) throw new ApiError(404, "That piece no longer exists.", "not_found");
  const url = req.nextUrl;
  if (url.searchParams.get("kind") === "certificate") {
    if (cur.certificate) await removeFile(cur.certificate.key);
    const next = await store.saveProduct({ ...cur, certificate: undefined, updatedAt: new Date().toISOString() });
    await audit("product.certificate.remove", "product", cur.sku);
    return { product: next };
  }
  const key = url.searchParams.get("key") ?? "";
  const hit = cur.images.find((i) => (i.key ?? i.src) === key);
  if (!hit) throw new ApiError(404, "That photograph is not on this piece.", "not_found");
  if (hit.key) await removeFile(hit.key, hit.src);
  const next = await store.saveProduct({ ...cur, images: cur.images.filter((i) => i !== hit), updatedAt: new Date().toISOString() });
  await audit("product.images.remove", "product", cur.sku, { image: key }, null);
  publishCatalogChange({ slug: next.slug, collections: next.collections });
  return { product: next };
});
