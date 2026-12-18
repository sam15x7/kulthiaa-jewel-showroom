import "server-only";
import { randomUUID } from "node:crypto";
import { env } from "./env";

export interface LimitResult {
  ok: boolean;
  remaining: number;
  retryAfterS: number;
}

const g = globalThis as unknown as { __kjHits?: Map<string, number[]> };

/** Sliding-window log in process memory. The development fallback, and the safety net if Upstash is unreachable. */
function memoryLimit(key: string, limit: number, windowMs: number): LimitResult {
  const hits = (g.__kjHits ??= new Map());
  const now = Date.now();
  const fresh = (hits.get(key) ?? []).filter((t: number) => now - t < windowMs);
  fresh.push(now);
  hits.set(key, fresh);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t: number) => now - t < windowMs)) hits.delete(k);
  }
  const ok = fresh.length <= limit;
  return { ok, remaining: Math.max(0, limit - fresh.length), retryAfterS: ok ? 0 : Math.ceil((fresh[0] + windowMs - now) / 1000) };
}

/** Sliding window on Upstash Redis through its REST pipeline: a sorted set of attempt timestamps per key. */
async function upstashLimit(key: string, limit: number, windowMs: number): Promise<LimitResult> {
  const now = Date.now();
  const k = `kj:rl:${key}`;
  const res = await fetch(`${env.upstashUrl}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.upstashToken}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["ZREMRANGEBYSCORE", k, 0, now - windowMs],
      ["ZADD", k, now, `${now}-${randomUUID()}`],
      ["ZCARD", k],
      ["ZRANGE", k, 0, 0, "WITHSCORES"],
      ["PEXPIRE", k, windowMs],
    ]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  const out = (await res.json()) as Array<{ result: unknown }>;
  const used = Number(out[2]?.result ?? 0);
  const oldest = Number((out[3]?.result as string[] | undefined)?.[1] ?? now);
  const ok = used <= limit;
  return { ok, remaining: Math.max(0, limit - used), retryAfterS: ok ? 0 : Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<LimitResult> {
  if (env.upstashUrl && env.upstashToken) {
    try {
      return await upstashLimit(key, limit, windowMs);
    } catch (e) {
      console.error("[ratelimit] Upstash unavailable, using in-memory window:", e instanceof Error ? e.message : e);
    }
  }
  return memoryLimit(key, limit, windowMs);
}

export const LIMITS = {
  login: { limit: 5, windowMs: 15 * 60_000 },
  booking: { limit: 5, windowMs: 60 * 60_000 },
  upload: { limit: 40, windowMs: 10 * 60_000 },
  lookbookPin: { limit: 8, windowMs: 15 * 60_000 },
} as const;
