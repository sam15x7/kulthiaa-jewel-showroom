import "server-only";
import { cookies, headers } from "next/headers";
import type { NextRequest } from "next/server";
import { decrypt, encrypt, hashIp, hmacHex, randomToken, safeEqual, sha256Hex, uuid } from "./crypto";
import { env } from "./env";
import { hashPassword, verifyDummy, verifyPassword } from "./password";
import { isDemoRevoked, mintDemoToken, readDemoToken } from "./demo-session";
import { rateLimit, LIMITS } from "./ratelimit";
import { getStore } from "./store";
import { newTotpSecret, otpauthUri, verifyTotp } from "./totp";
import type { PublicUser, Role, SessionRecord, User } from "./types";

export const SESSION_COOKIE = "__Host-kj_session";
export const SESSION_HOURS = 12;
const SESSION_MS = SESSION_HOURS * 3_600_000;
const SLIDE_AFTER_MS = 5 * 60_000;
const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60_000;

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export const toPublicUser = (u: User): PublicUser => ({ id: u.id, username: u.username, displayName: u.displayName, role: u.role, totpEnabled: u.totpEnabled, disabled: u.disabled, createdAt: u.createdAt });

export function clientIp(h: Headers): string {
  return h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "0.0.0.0";
}

export interface AuthContext {
  user: User;
  session: SessionRecord;
  /** Per-session CSRF token, derived from the session id with a server-only key. */
  csrf: string;
  /** True when the sliding expiry moved forward, so the cookie lifetime should be refreshed too. */
  extended: boolean;
}

export const csrfFor = (sessionId: string) => hmacHex("csrf", sessionId);

export function sessionCookie(token: string, maxAgeS = SESSION_HOURS * 3600) {
  return { name: SESSION_COOKIE, value: token, httpOnly: true, secure: true, sameSite: "strict" as const, path: "/", maxAge: maxAgeS };
}

/** Resolve a raw token to a live session: not expired, user enabled. Slides the 12-hour expiry forward. */
export async function resolveToken(token: string | undefined | null): Promise<AuthContext | null> {
  if (!token || token.length < 32 || token.length > 160) return null;
  const store = await getStore();
  let session = await store.getSessionByHash(sha256Hex(token));
  if (!session && env.demo) session = await demoSession(token);
  if (!session) return null;
  const now = Date.now();
  if (Date.parse(session.expiresAt) <= now) {
    await store.deleteSession(session.id);
    return null;
  }
  const user = await store.getUserById(session.userId);
  if (!user || user.disabled) return null;
  let extended = false;
  if (now - Date.parse(session.lastSeenAt) > SLIDE_AFTER_MS) {
    const next = { lastSeenAt: new Date(now).toISOString(), expiresAt: new Date(now + SESSION_MS).toISOString() };
    await store.touchSession(session.id, next.lastSeenAt, next.expiresAt);
    Object.assign(session, next);
    extended = true;
  }
  return { user, session, csrf: csrfFor(session.id), extended };
}

/** Demo only: another instance issued this token. Accept it if it is signed, unexpired and not signed out here. */
async function demoSession(token: string): Promise<SessionRecord | null> {
  const t = readDemoToken(token);
  if (!t || t.iat + SESSION_MS <= Date.now() || t.iat > Date.now() + 60_000) return null;
  const user = await (await getStore()).getUserByUsername(t.username);
  if (!user || isDemoRevoked(user.id, t.sid, t.iat)) return null;
  const at = new Date(t.iat).toISOString();
  return { id: t.sid, userId: user.id, tokenHash: sha256Hex(token), createdAt: at, lastSeenAt: new Date().toISOString(), expiresAt: new Date(t.iat + SESSION_MS).toISOString(), ipHash: "-", userAgent: "" };
}

/** For server components and layouts. Reads the cookie from the current request. */
export async function getAuth(): Promise<AuthContext | null> {
  return resolveToken((await cookies()).get(SESSION_COOKIE)?.value);
}

const RANK: Record<Role, number> = { SALON_STAFF: 1, DIRECTOR: 2 };

/**
 * The guard every admin handler calls first. 401 with no valid session, 403 when the role is too low.
 * A Director satisfies any requirement; Salon staff satisfy only SALON_STAFF.
 */
export async function requireSession(req: NextRequest | Request, role: Role = "SALON_STAFF"): Promise<AuthContext> {
  const raw = req.headers.get("cookie") ?? "";
  const match = raw.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  const auth = await resolveToken(match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : null);
  if (!auth) throw new ApiError(401, "Sign in to continue.", "unauthenticated");
  if (RANK[auth.user.role] < RANK[role]) throw new ApiError(403, "Your role is not allowed to do that.", "forbidden", { actor: auth });
  const method = req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    // CSRF: SameSite=Strict already blocks cross-site cookies; the origin check and a per-session token back it up.
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (origin && host && new URL(origin).host !== host) throw new ApiError(403, "Cross-origin request refused.", "bad_origin");
    const sent = req.headers.get("x-csrf-token") ?? "";
    if (!safeEqual(sent, auth.csrf)) throw new ApiError(403, "Session check failed. Reload the page and try again.", "bad_csrf");
  }
  return auth;
}

export interface LoginInput {
  username: string;
  password: string;
  code?: string;
  ip: string;
  userAgent: string;
}

export type LoginResult =
  | { ok: true; token: string; user: PublicUser; csrf: string }
  | { ok: false; status: number; code: string; message: string; retryAfterS?: number; userId?: string; username?: string };

export async function login(i: LoginInput): Promise<LoginResult> {
  const store = await getStore();
  const ipKey = hashIp(i.ip);
  const limit = await rateLimit(`login:${ipKey}`, LIMITS.login.limit, LIMITS.login.windowMs);
  if (!limit.ok) return { ok: false, status: 429, code: "rate_limited", message: "Too many attempts. Try again later.", retryAfterS: limit.retryAfterS };

  const user = await store.getUserByUsername(i.username.trim().toLowerCase());
  const generic: LoginResult = { ok: false, status: 401, code: "invalid_credentials", message: "That username and password do not match.", username: i.username.slice(0, 64) };

  if (!user || user.disabled) {
    await verifyDummy(i.password);
    return generic;
  }
  if (user.lockedUntil && user.lockedUntil > Date.now()) {
    await verifyDummy(i.password);
    return { ok: false, status: 423, code: "locked", message: "This account is locked after repeated failed attempts. Try again in 15 minutes.", retryAfterS: Math.ceil((user.lockedUntil - Date.now()) / 1000), userId: user.id, username: user.username };
  }
  const good = await verifyPassword(user.passwordHash, i.password);
  if (!good) {
    const failed = user.failedAttempts + 1;
    await store.updateUser(user.id, failed >= LOCK_AFTER ? { failedAttempts: 0, lockedUntil: Date.now() + LOCK_MS } : { failedAttempts: failed });
    return { ...generic, userId: user.id };
  }
  if (user.totpEnabled && user.totpSecretEnc) {
    if (!i.code) return { ok: false, status: 401, code: "totp_required", message: "Enter the 6-digit code from your authenticator app.", userId: user.id, username: user.username };
    const secret = decrypt(user.totpSecretEnc, "totp", user.id).toString("utf8");
    if (!verifyTotp(secret, i.code.trim())) {
      const failed = user.failedAttempts + 1;
      await store.updateUser(user.id, failed >= LOCK_AFTER ? { failedAttempts: 0, lockedUntil: Date.now() + LOCK_MS } : { failedAttempts: failed });
      return { ok: false, status: 401, code: "totp_invalid", message: "That code is not right, or has expired.", userId: user.id, username: user.username };
    }
  }
  await store.updateUser(user.id, { failedAttempts: 0, lockedUntil: null });
  const now = Date.now();
  const sid = uuid();
  const token = env.demo ? mintDemoToken(user.username, sid, now) : randomToken(32);
  const session = await store.createSession({
    id: sid,
    userId: user.id,
    tokenHash: sha256Hex(token),
    createdAt: new Date(now).toISOString(),
    lastSeenAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_MS).toISOString(),
    ipHash: ipKey,
    userAgent: i.userAgent.slice(0, 200),
  });
  return { ok: true, token, user: toPublicUser(user), csrf: csrfFor(session.id) };
}

/* ---------- Two-factor setup (Directors) ---------- */

export async function beginTotp(user: User) {
  const secret = newTotpSecret();
  const store = await getStore();
  await store.updateUser(user.id, { totpSecretEnc: encrypt(secret, "totp", user.id), totpEnabled: false });
  return { secret, uri: otpauthUri(secret, user.username) };
}

export async function confirmTotp(user: User, code: string): Promise<boolean> {
  if (!user.totpSecretEnc) return false;
  const secret = decrypt(user.totpSecretEnc, "totp", user.id).toString("utf8");
  if (!verifyTotp(secret, code)) return false;
  await (await getStore()).updateUser(user.id, { totpEnabled: true });
  return true;
}

export async function disableTotp(user: User, password: string): Promise<boolean> {
  if (!(await verifyPassword(user.passwordHash, password))) return false;
  await (await getStore()).updateUser(user.id, { totpEnabled: false, totpSecretEnc: null });
  return true;
}

export async function changePassword(user: User, current: string, next: string): Promise<boolean> {
  if (!(await verifyPassword(user.passwordHash, current))) return false;
  await (await getStore()).updateUser(user.id, { passwordHash: await hashPassword(next) });
  return true;
}

export async function requestIp(): Promise<string> {
  return clientIp(await headers());
}

export const authEnv = { demo: env.demo };
