import "server-only";
import { del, get, put } from "@vercel/blob";
import { decryptBytes, encryptBytes } from "./crypto";
import { env } from "./env";

/**
 * Object storage.
 *  - Production: Vercel Blob. Gallery photos are public blobs; certificate scans are encrypted with
 *    AES-256-GCM before upload AND stored as private blobs, so they are readable only through an
 *    authenticated route that decrypts them.
 *  - Demo: process memory, served from /api/media/<key>.
 */
const g = globalThis as unknown as { __kjFiles?: Map<string, { bytes: Buffer; mime: string }> };
const mem = () => (g.__kjFiles ??= new Map());
const blobEnabled = () => !env.demo && Boolean(env.blobToken);

export async function putPublic(key: string, bytes: Buffer, mime: string): Promise<string> {
  if (blobEnabled()) {
    const r = await put(key, bytes, { access: "public", contentType: mime, addRandomSuffix: false, allowOverwrite: false });
    return r.url;
  }
  mem().set(key, { bytes, mime });
  return `/api/media/${encodeURIComponent(key)}`;
}

export async function putPrivate(key: string, bytes: Buffer, mime: string): Promise<void> {
  const sealed = encryptBytes(bytes, "certificates", key);
  if (blobEnabled()) {
    await put(key, sealed, { access: "private", contentType: "application/octet-stream", addRandomSuffix: false, allowOverwrite: false });
    return;
  }
  mem().set(key, { bytes: sealed, mime });
}

export async function getPrivate(key: string): Promise<Buffer | null> {
  if (blobEnabled()) {
    const r = await get(key, { access: "private" });
    if (!r || r.statusCode !== 200) return null;
    return decryptBytes(Buffer.from(await new Response(r.stream).arrayBuffer()), "certificates", key);
  }
  const f = mem().get(key);
  return f ? decryptBytes(f.bytes, "certificates", key) : null;
}

export function getMemoryPublic(key: string) {
  return mem().get(key) ?? null;
}

export async function removeFile(key: string, publicUrl?: string): Promise<void> {
  if (blobEnabled()) {
    try {
      await del(publicUrl && /^https?:/.test(publicUrl) ? publicUrl : key);
    } catch (e) {
      console.error("[storage] delete failed", e instanceof Error ? e.message : e);
    }
    return;
  }
  mem().delete(key);
}
