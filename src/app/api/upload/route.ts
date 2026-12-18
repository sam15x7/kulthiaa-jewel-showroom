import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError, clientIp, requireSession } from "@/server/auth";
import { hashIp, uuid } from "@/server/crypto";
import { LIMITS, rateLimit } from "@/server/ratelimit";
import { publishCatalogChange } from "@/server/revalidate";
import { COLLECTION_SLUGS } from "@/server/schemas";
import { getStore } from "@/server/store";
import { putPrivate, putPublic } from "@/server/storage";
import { MAX_BYTES, UploadError, processCertificate, processImage, sniff } from "@/server/upload";
import type { ProductImage } from "@/lib/types";


const fields = z.object({
  kind: z.enum(["gallery", "certificate", "collection-cover", "collection-banner"]),
  productId: z.string().max(64).optional(),
  slug: z.enum(COLLECTION_SLUGS).optional(),
});

const fail = (status: number, message: string, code: string) => NextResponse.json({ error: message, code }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Multipart upload: up to 6 gallery photos and one private certificate per piece, plus collection covers and banners.
 * Directors only. Every file is identified by its magic bytes, capped at 5 MB, re-encoded (photos) and stored under a random UUID name.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireSession(req, "DIRECTOR");
    const limit = await rateLimit(`upload:${auth.user.id}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
    if (!limit.ok) return fail(429, "Too many uploads. Wait a few minutes.", "rate_limited");
    const declared = Number(req.headers.get("content-length") ?? 0);
    if (declared > MAX_BYTES + 64 * 1024) return fail(413, "Files can be at most 5 MB.", "too_large");

    const form = await req.formData();
    const meta = fields.safeParse({ kind: form.get("kind"), productId: form.get("productId") ?? undefined, slug: form.get("slug") ?? undefined });
    if (!meta.success) return fail(400, "Tell us what the file is for.", "invalid");
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return fail(400, "Choose a file to upload.", "invalid");
    if (file.size > MAX_BYTES) return fail(413, "Files can be at most 5 MB.", "too_large");
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length > MAX_BYTES) return fail(413, "Files can be at most 5 MB.", "too_large");
    if (!sniff(bytes)) return fail(415, "Only JPEG, PNG, WebP photographs and PDF certificates are accepted.", "unsupported_type");

    const store = await getStore();
    const ipHash = hashIp(clientIp(req.headers));
    const log = (action: string, entityId: string, after: unknown) =>
      store.appendAudit({ actorId: auth.user.id, actorName: auth.user.username, role: auth.user.role, action, entity: "upload", entityId, ipHash, before: null, after });

    if (meta.data.kind === "collection-cover" || meta.data.kind === "collection-banner") {
      if (!meta.data.slug) return fail(400, "Choose a collection.", "invalid");
      const img = await processImage(bytes);
      const src = await putPublic(img.key.replace("products/", "collections/"), img.bytes, img.mime);
      const stored: ProductImage = { src, key: img.key.replace("products/", "collections/"), width: img.width, height: img.height, bg: img.bg, tone: img.tone, alt: `${meta.data.slug} ${meta.data.kind === "collection-cover" ? "cover" : "banner"}` };
      const covers = await store.listCovers();
      const cur = covers.find((c) => c.slug === meta.data.slug);
      const next = { slug: meta.data.slug, cover: cur?.cover, banner: cur?.banner, updatedAt: new Date().toISOString() };
      if (meta.data.kind === "collection-cover") next.cover = stored;
      else next.banner = stored;
      await store.saveCover(next);
      await log("collection.cover", meta.data.slug, { kind: meta.data.kind, key: stored.key });
      publishCatalogChange({ collections: [meta.data.slug], covers: true });
      return NextResponse.json({ cover: next }, { headers: { "Cache-Control": "no-store" } });
    }

    if (!meta.data.productId) return fail(400, "Choose a piece.", "invalid");
    const product = await store.getProductById(meta.data.productId);
    if (!product) return fail(404, "That piece no longer exists.", "not_found");

    if (meta.data.kind === "certificate") {
      const cert = await processCertificate(bytes);
      await putPrivate(cert.key, cert.bytes, cert.mime);
      const next = await store.saveProduct({ ...product, certificate: { key: cert.key, mime: cert.mime, bytes: cert.bytes.length, uploadedAt: new Date().toISOString() }, updatedAt: new Date().toISOString() });
      await log("product.certificate.upload", product.sku, { mime: cert.mime });
      publishCatalogChange({ slug: next.slug });
      return NextResponse.json({ product: next }, { headers: { "Cache-Control": "no-store" } });
    }

    if (product.images.filter((i) => i.key).length + product.images.filter((i) => !i.key).length >= 6) return fail(400, "A piece can have up to six photographs.", "too_many");
    const img = await processImage(bytes);
    const src = await putPublic(img.key, img.bytes, img.mime);
    const stored: ProductImage = { src, key: img.key, width: img.width, height: img.height, bg: img.bg, tone: img.tone, alt: `${product.name} ${product.sku}` };
    const next = await store.saveProduct({ ...product, images: [...product.images, stored], updatedAt: new Date().toISOString() });
    await log("product.images.upload", product.sku, { key: img.key, bytes: img.bytes.length });
    publishCatalogChange({ slug: next.slug, collections: next.collections });
    return NextResponse.json({ product: next }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ApiError) return fail(e.status, e.message, e.code ?? "error");
    if (e instanceof UploadError) return fail(400, e.message, "invalid_file");
    console.error("[upload]", e instanceof Error ? e.stack : e);
    return fail(500, "The upload failed on our side. Nothing was saved.", "server_error");
  }
}
void uuid;
