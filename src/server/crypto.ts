import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/* ---------- Key material ---------- */

function parseKey(raw: string): Buffer {
  if (/^[0-9a-f]{64}$/i.test(raw)) return Buffer.from(raw, "hex");
  const b = Buffer.from(raw, "base64");
  if (b.length !== 32) throw new Error("VAULT_ENCRYPTION_KEY must be 32 bytes, as 64 hex characters or base64.");
  return b;
}

const g = globalThis as unknown as { __kjDemoKey?: Buffer };

/**
 * The 256-bit root key. Demo mode without a key uses a fixed, published key: every demo instance must agree on it
 * (see demo-session.ts), and the demo holds no real data and publishes its logins. Outside demo mode a key is required.
 */
function rootKey(): Buffer {
  if (env.vaultKeyRaw) return parseKey(env.vaultKeyRaw);
  if (!env.demo) throw new Error("VAULT_ENCRYPTION_KEY is required outside demo mode.");
  return (g.__kjDemoKey ??= createHash("sha256").update("kulthiaa-jewel:public-demo-key:v1").digest());
}

const subkeys = new Map<string, Buffer>();
/** One independent 256-bit key per purpose, derived with HKDF-SHA256, so a leak of one use never exposes another. */
export function subkey(purpose: string): Buffer {
  let k = subkeys.get(purpose);
  if (!k) {
    k = Buffer.from(hkdfSync("sha256", rootKey(), Buffer.alloc(0), `kulthiaa-jewel:${purpose}`, 32));
    subkeys.set(purpose, k);
  }
  return k;
}

/* ---------- Encodings and hashes ---------- */

export const b64url = (b: Buffer) => b.toString("base64url");
export const fromB64url = (s: string) => Buffer.from(s, "base64url");
export const sha256Hex = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
export const uuid = () => randomUUID();

/** An opaque 256-bit token, base64url. */
export function randomToken(bytes = 32): string {
  return b64url(randomBytes(bytes));
}

export function hmacHex(purpose: string, data: string): string {
  return createHmac("sha256", subkey(purpose)).update(data).digest("hex");
}

/**
 * Constant-time equality for secrets of any length: both sides are hashed first, so neither the
 * comparison time nor an early length check reveals anything about the secret.
 */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Salted-by-key hash of an IP address. Stored in the audit log instead of the address itself. */
export function hashIp(ip: string): string {
  return hmacHex("ip-hash", ip).slice(0, 24);
}

/* ---------- AES-256-GCM at rest ---------- */

/** Encrypts with a fresh random 96-bit IV. Output: v1.<iv>.<tag>.<ciphertext>, all base64url. */
export function encrypt(plain: string | Buffer, purpose: string, aad?: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", subkey(purpose), iv);
  if (aad) cipher.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
  return ["v1", b64url(iv), b64url(cipher.getAuthTag()), b64url(ct)].join(".");
}

export function decrypt(payload: string, purpose: string, aad?: string): Buffer {
  const [v, iv, tag, ct] = payload.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("Unrecognised ciphertext.");
  const d = createDecipheriv("aes-256-gcm", subkey(purpose), fromB64url(iv));
  if (aad) d.setAAD(Buffer.from(aad));
  d.setAuthTag(fromB64url(tag));
  return Buffer.concat([d.update(fromB64url(ct)), d.final()]);
}

export function encryptBytes(plain: Buffer, purpose: string, aad?: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", subkey(purpose), iv);
  if (aad) cipher.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), ct]);
}

export function decryptBytes(blob: Buffer, purpose: string, aad?: string): Buffer {
  if (blob[0] !== 1) throw new Error("Unrecognised ciphertext.");
  const d = createDecipheriv("aes-256-gcm", subkey(purpose), blob.subarray(1, 13));
  if (aad) d.setAAD(Buffer.from(aad));
  d.setAuthTag(blob.subarray(13, 29));
  return Buffer.concat([d.update(blob.subarray(29)), d.final()]);
}
