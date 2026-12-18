import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { uuid } from "@/server/crypto";
import { newLookbookToken, pinDigest } from "@/server/lookbook-token";
import { lookbookInput } from "@/server/schemas";
import { env } from "@/server/env";

export const GET = route({ role: "SALON_STAFF" }, async ({ store }) => ({
  lookbooks: (await store.listLookbooks()).map(({ tokenHash, pinHash, ...l }) => ({ ...l, hasPin: Boolean(pinHash), active: !l.revokedAt && Date.parse(l.expiresAt) > Date.now() })),
}));

/** Salon staff and Directors can both prepare a private lookbook for a client. The link is shown once and never stored in the clear. */
export const POST = route({ role: "SALON_STAFF", body: lookbookInput }, async ({ body, store, auth, audit, req }) => {
  const products = await store.listProducts();
  const picked = body.skus.map((s) => products.find((p) => p.sku === s && p.published && !p.archived));
  if (picked.some((p) => !p)) throw new ApiError(400, "One of those pieces is not on the public catalogue.", "invalid");
  const { token, hash } = newLookbookToken();
  const id = uuid();
  const lb = await store.createLookbook({
    id,
    tokenHash: hash,
    clientName: body.clientName,
    skus: [...new Set(body.skus)],
    showPrices: body.showPrices,
    pinHash: body.pin ? pinDigest(id, body.pin) : null,
    expiresAt: new Date(Date.now() + body.days * 86_400_000).toISOString(),
    createdAt: new Date().toISOString(),
    createdBy: auth!.user.username,
    revokedAt: null,
    views: 0,
  });
  await audit("lookbook.create", "lookbook", id, null, { client: body.clientName, skus: lb.skus, showPrices: body.showPrices, expiresAt: lb.expiresAt, pin: Boolean(body.pin) });
  const origin = env.siteUrl || req.nextUrl.origin;
  const url = `${origin}/private/${token}`;
  const first = body.clientName.split(/\s+/)[0];
  const message = `Namaste ${first}, I have put together a private lookbook for you from Kulthiaa Jewel: ${url}${body.pin ? " (I will share the PIN separately.)" : ""} It is open until ${new Date(lb.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}.`;
  return { id, url, whatsappUrl: `https://wa.me/?text=${encodeURIComponent(message)}`, expiresAt: lb.expiresAt };
});
