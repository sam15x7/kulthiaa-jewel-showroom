import { route } from "@/server/api";
import { buildNewProduct } from "@/server/products";
import { publishCatalogChange } from "@/server/revalidate";
import { productInput } from "@/server/schemas";

/** Every piece, hidden and archived included, with internal notes. For the vault portal only. */
export const GET = route({ role: "SALON_STAFF" }, async ({ store }) => ({ products: (await store.listProducts()).sort((a, b) => b.price - a.price) }));

export const POST = route({ role: "DIRECTOR", body: productInput }, async ({ body, store, audit }) => {
  const p = await store.saveProduct(await buildNewProduct(store, body));
  await audit("product.create", "product", p.sku, null, { sku: p.sku, name: p.name, price: p.price, published: p.published });
  publishCatalogChange({ slug: p.slug, collections: p.collections });
  return { product: p };
});
