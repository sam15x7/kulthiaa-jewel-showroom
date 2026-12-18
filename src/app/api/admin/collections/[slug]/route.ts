import { z } from "zod";
import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { publishCatalogChange } from "@/server/revalidate";
import { COLLECTION_SLUGS } from "@/server/schemas";
import { removeFile } from "@/server/storage";

/** Remove a collection's custom cover or banner (?kind=cover|banner) so the default photography returns. */
export const DELETE = route<undefined, { slug: string }>({ role: "DIRECTOR" }, async ({ params, req, store, audit }) => {
  const slug = z.enum(COLLECTION_SLUGS).safeParse(params.slug);
  if (!slug.success) throw new ApiError(404, "Unknown collection.", "not_found");
  const kind = req.nextUrl.searchParams.get("kind") === "banner" ? "banner" : "cover";
  const cur = (await store.listCovers()).find((c) => c.slug === slug.data);
  const old = cur?.[kind];
  if (!cur || !old) throw new ApiError(404, "Nothing to remove.", "not_found");
  if (old.key) await removeFile(old.key, old.src);
  await store.saveCover({ ...cur, [kind]: undefined, updatedAt: new Date().toISOString() });
  await audit("collection.cover.remove", "collection", slug.data, { [kind]: old.key ?? old.src }, null);
  publishCatalogChange({ collections: [slug.data], covers: true });
  return { ok: true };
});
