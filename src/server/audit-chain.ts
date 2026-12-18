import "server-only";
import { sha256Hex } from "./crypto";
import type { AuditEntry } from "./types";

export const GENESIS_HASH = "0".repeat(64);

function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
    .join(",")}}`;
}

/** Each row's hash covers the previous row's hash, so editing or deleting any past row breaks every later one. */
export function chainHash(prevHash: string, e: Omit<AuditEntry, "id" | "prevHash" | "hash">): string {
  return sha256Hex(
    prevHash +
      canonical({
        at: e.at,
        actorId: e.actorId,
        actorName: e.actorName,
        role: e.role,
        action: e.action,
        entity: e.entity,
        entityId: e.entityId,
        ipHash: e.ipHash,
        before: e.before,
        after: e.after,
      }),
  );
}

export function verifyChain(rows: AuditEntry[]): { ok: boolean; checked: number; brokenAt?: number } {
  let prev = GENESIS_HASH;
  for (const r of rows) {
    if (r.prevHash !== prev || chainHash(prev, r) !== r.hash) return { ok: false, checked: rows.length, brokenAt: r.id };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length };
}
