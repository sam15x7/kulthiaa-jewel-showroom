import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { getPrivate } from "@/server/storage";

/** The private IGI/BIS scan. Decrypted on the fly, only for a signed-in user, never cached, never public. */
export const GET = route<undefined, { id: string }>({ role: "SALON_STAFF" }, async ({ params, store, audit }) => {
  const p = await store.getProductById(params.id);
  if (!p?.certificate) throw new ApiError(404, "No certificate is on file for this piece.", "not_found");
  const bytes = await getPrivate(p.certificate.key);
  if (!bytes) throw new ApiError(404, "The certificate file is missing.", "not_found");
  await audit("product.certificate.view", "product", p.sku);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": p.certificate.mime,
      "Content-Disposition": `inline; filename="certificate-${p.sku}.${p.certificate.mime === "application/pdf" ? "pdf" : "webp"}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
    },
  });
});
