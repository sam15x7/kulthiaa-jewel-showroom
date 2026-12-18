import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";

/** Expire at once: a published piece must never be served stale (no stale-while-revalidate window). */
const NOW = { expire: 0 } as const;

/** Make a catalogue change visible on the public site immediately. */
export function publishCatalogChange(opts: { slug?: string; collections?: string[]; covers?: boolean } = {}) {
  revalidateTag("catalog", NOW);
  if (opts.slug) {
    revalidateTag(`piece:${opts.slug}`, NOW);
    revalidatePath(`/piece/${opts.slug}`);
  }
  revalidatePath("/");
  revalidatePath("/catalog");
  for (const c of opts.collections ?? []) revalidatePath(`/collections/${c}`);
  if (opts.covers) revalidatePath("/collections/[slug]", "page");
}
