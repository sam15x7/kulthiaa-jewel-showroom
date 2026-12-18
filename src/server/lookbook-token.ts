import "server-only";
import { b64url, hmacHex, randomToken, safeEqual, sha256Hex } from "./crypto";
import { randomBytes } from "node:crypto";

/** 256 random bits plus a short HMAC signature, so forged or mistyped links are refused without touching the database. */
export function newLookbookToken(): { token: string; hash: string } {
  const raw = b64url(randomBytes(32));
  const token = `${raw}.${hmacHex("lookbook-token", raw).slice(0, 22)}`;
  return { token, hash: sha256Hex(token) };
}

export function lookbookTokenHash(token: string): string | null {
  const [raw, sig, extra] = token.split(".");
  if (!raw || !sig || extra !== undefined || raw.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  if (!safeEqual(sig, hmacHex("lookbook-token", raw).slice(0, 22))) return null;
  return sha256Hex(token);
}

export const pinDigest = (lookbookId: string, pin: string) => hmacHex("lookbook-pin", `${lookbookId}:${pin}`);

export function unlockCookieValue(lookbookId: string, ttlMs = 6 * 3_600_000): string {
  const exp = Date.now() + ttlMs;
  return `${exp}.${hmacHex("lookbook-unlock", `${lookbookId}:${exp}`)}`;
}

export function unlockValid(lookbookId: string, value: string | undefined): boolean {
  if (!value) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, hmacHex("lookbook-unlock", `${lookbookId}:${exp}`));
}

export const unlockCookieName = (lookbookId: string) => `kj_lb_${lookbookId.replace(/[^a-z0-9]/gi, "").slice(0, 12)}`;
export { randomToken };
