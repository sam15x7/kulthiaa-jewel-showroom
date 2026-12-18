import "server-only";
import { b64url, fromB64url, hmacHex, safeEqual } from "./crypto";

/**
 * Demo mode only. A demo deployment runs as several short-lived serverless instances that do not share memory,
 * so a login held in one instance's memory would be refused by the next. A demo session is therefore also a
 * signed token (username, session id, issue time) that any instance can check. Sign-out is recorded in the
 * instance that handles it, which is the honest limit of a demo without shared storage.
 * With a database configured none of this is used: sessions are opaque random tokens held server-side.
 */
export const DEMO_TOKEN_PREFIX = "d.";

const sign = (body: string) => hmacHex("demo-session", body).slice(0, 32);

export function mintDemoToken(username: string, sid: string, iatMs: number): string {
  const body = b64url(Buffer.from(`${username}|${sid}|${iatMs}`));
  return `${DEMO_TOKEN_PREFIX}${body}.${sign(body)}`;
}

export function readDemoToken(token: string): { username: string; sid: string; iat: number } | null {
  if (!token.startsWith(DEMO_TOKEN_PREFIX)) return null;
  const [body, mac, extra] = token.slice(DEMO_TOKEN_PREFIX.length).split(".");
  if (!body || !mac || extra !== undefined || !safeEqual(mac, sign(body))) return null;
  const [username, sid, iat] = fromB64url(body).toString("utf8").split("|");
  const t = Number(iat);
  if (!username || !sid || !Number.isFinite(t)) return null;
  return { username, sid, iat: t };
}

const g = globalThis as unknown as { __kjRevoked?: { sessions: Set<string>; users: Map<string, { at: number; except?: string }> } };
const rev = () => (g.__kjRevoked ??= { sessions: new Set(), users: new Map() });

export const revokeDemoSession = (sid: string) => void rev().sessions.add(sid);
export const revokeDemoUserSessions = (userId: string, exceptSid?: string) => void rev().users.set(userId, { at: Date.now(), except: exceptSid });

export function isDemoRevoked(userId: string, sid: string, iat: number): boolean {
  const r = rev();
  if (r.sessions.has(sid)) return true;
  const u = r.users.get(userId);
  return Boolean(u && iat <= u.at && u.except !== sid);
}
