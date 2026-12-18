import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError, SESSION_COOKIE, SESSION_HOURS, clientIp, requireSession, sessionCookie, type AuthContext } from "./auth";
import { hashIp } from "./crypto";
import { getStore } from "./store";
import type { Role, Store } from "./types";

export interface Ctx<B, P> {
  req: NextRequest;
  auth: AuthContext | null;
  store: Store;
  body: B;
  params: P;
  ip: string;
  ipHash: string;
  /** Append to the immutable audit log as the signed-in actor. */
  audit: (action: string, entity: string, entityId: string, before?: unknown, after?: unknown) => Promise<void>;
}

interface Options<S extends z.ZodType | undefined> {
  /** Minimum role. Omit for a public route. */
  role?: Role;
  /** Zod schema for the JSON body. Required for writes that take input. */
  body?: S;
  /** Zod schema for the query string. */
  query?: z.ZodType;
}

type Handler<S extends z.ZodType | undefined, P> = (ctx: Ctx<S extends z.ZodType ? z.infer<S> : undefined, P>) => Promise<unknown> | unknown;

/**
 * The single wrapper every route handler goes through: session and role guard (401/403), CSRF, zod
 * validation (400), uniform error shape, audit on denial, and cookie lifetime refresh.
 */
export function route<S extends z.ZodType | undefined = undefined, P = Record<string, string>>(opts: Options<S>, handler: Handler<S, P>) {
  return async (req: NextRequest, rc: { params: Promise<P> }): Promise<Response> => {
    const ip = clientIp(req.headers);
    const ipHash = hashIp(ip);
    let store: Store | undefined;
    let auth: AuthContext | null = null;
    try {
      store = await getStore();
      if (opts.role) auth = await requireSession(req, opts.role);
      let body: unknown = undefined;
      if (opts.body) {
        const type = req.headers.get("content-type") ?? "";
        if (!type.includes("application/json")) throw new ApiError(415, "Send JSON.", "unsupported_media_type");
        const text = await req.text();
        if (text.length > 1_000_000) throw new ApiError(413, "Request too large.", "too_large");
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          throw new ApiError(400, "That request was not valid JSON.", "bad_json");
        }
        const parsed = opts.body.safeParse(json);
        if (!parsed.success) throw new ApiError(400, "Check the highlighted fields.", "invalid", { issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
        body = parsed.data;
      }
      if (opts.query) {
        const parsed = opts.query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
        if (!parsed.success) throw new ApiError(400, "Invalid query.", "invalid");
      }
      const s = store;
      const a = auth;
      const ctx: Ctx<never, P> = {
        req,
        auth: a,
        store: s,
        body: body as never,
        params: await rc.params,
        ip,
        ipHash,
        audit: async (action, entity, entityId, before, after) => {
          await s.appendAudit({ actorId: a?.user.id ?? null, actorName: a?.user.username ?? "anonymous", role: a?.user.role ?? "ANONYMOUS", action, entity, entityId, ipHash, before: before ?? null, after: after ?? null });
        },
      };
      const out = await (handler as unknown as (c: Ctx<never, P>) => unknown)(ctx);
      const res = out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
      if (auth?.extended) {
        const c = sessionCookie(decodeToken(req) ?? "", SESSION_HOURS * 3600);
        if (c.value) res.headers.append("Set-Cookie", serialize(c));
      }
      res.headers.set("Cache-Control", "no-store");
      return res;
    } catch (e) {
      if (e instanceof ApiError) {
        if (store && e.status === 403 && e.extra?.actor) {
          const actor = e.extra.actor as AuthContext;
          await store
            .appendAudit({ actorId: actor.user.id, actorName: actor.user.username, role: actor.user.role, action: "access.denied", entity: "route", entityId: new URL(req.url).pathname, ipHash, before: null, after: { method: req.method } })
            .catch(() => {});
        }
        const { actor, ...extra } = e.extra ?? {};
        void actor;
        return NextResponse.json({ error: e.message, code: e.code, ...extra }, { status: e.status, headers: { "Cache-Control": "no-store", ...(e.extra?.retryAfterS ? { "Retry-After": String(e.extra.retryAfterS) } : {}) } });
      }
      console.error("[api]", req.method, new URL(req.url).pathname, e instanceof Error ? e.stack : e);
      return NextResponse.json({ error: "Something went wrong on our side. Nothing was changed.", code: "server_error" }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  };
}

function decodeToken(req: Request): string | null {
  const m = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return m ? decodeURIComponent(m.slice(SESSION_COOKIE.length + 1)) : null;
}

export function serialize(c: ReturnType<typeof sessionCookie>): string {
  return `${c.name}=${encodeURIComponent(c.value)}; Max-Age=${c.maxAge}; Path=${c.path}; HttpOnly; Secure; SameSite=Strict`;
}

export const zId = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
