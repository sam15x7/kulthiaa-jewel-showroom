import { NextResponse } from "next/server";
import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { safeEqual } from "@/server/crypto";
import { lookbookTokenHash, pinDigest, unlockCookieName, unlockCookieValue } from "@/server/lookbook-token";
import { LIMITS, rateLimit } from "@/server/ratelimit";
import { pinInput } from "@/server/schemas";

export const POST = route<typeof pinInput, { token: string }>({ body: pinInput }, async ({ params, body, store, ipHash }) => {
  const limit = await rateLimit(`pin:${ipHash}`, LIMITS.lookbookPin.limit, LIMITS.lookbookPin.windowMs);
  if (!limit.ok) throw new ApiError(429, "Too many attempts. Try again later.", "rate_limited", { retryAfterS: limit.retryAfterS });
  const hash = lookbookTokenHash(decodeURIComponent(params.token));
  const lb = hash ? await store.getLookbookByHash(hash) : null;
  if (!lb || lb.revokedAt || Date.parse(lb.expiresAt) < Date.now() || !lb.pinHash) throw new ApiError(404, "This link is no longer available.", "not_found");
  if (!safeEqual(pinDigest(lb.id, body.pin), lb.pinHash)) throw new ApiError(401, "That PIN is not right.", "bad_pin");
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: unlockCookieName(lb.id), value: unlockCookieValue(lb.id), httpOnly: true, secure: true, sameSite: "strict", path: "/private", maxAge: 6 * 3600 });
  return res;
});
