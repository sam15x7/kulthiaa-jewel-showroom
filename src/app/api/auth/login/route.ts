import { NextResponse } from "next/server";
import { route, serialize } from "@/server/api";
import { login, sessionCookie } from "@/server/auth";
import { loginInput } from "@/server/schemas";

export const POST = route({ body: loginInput }, async ({ req, body, store, ip, ipHash }) => {
  const result = await login({ ...body, ip, userAgent: req.headers.get("user-agent") ?? "" });
  const log = (action: string, id: string | null, name: string) =>
    store.appendAudit({ actorId: id, actorName: name, role: "ANONYMOUS", action, entity: "session", entityId: name, ipHash, before: null, after: null });
  if (!result.ok) {
    if (result.code !== "totp_required") {
      await log(result.code === "rate_limited" ? "login.rate_limited" : result.code === "locked" ? "login.locked" : "login.failed", result.userId ?? null, result.username ?? body.username.slice(0, 64));
    }
    const status = result.code === "totp_required" ? 401 : result.status;
    return NextResponse.json({ error: result.message, code: result.code }, { status, headers: result.retryAfterS ? { "Retry-After": String(result.retryAfterS) } : undefined });
  }
  await store.appendAudit({ actorId: result.user.id, actorName: result.user.username, role: result.user.role, action: "login.success", entity: "session", entityId: result.user.id, ipHash, before: null, after: null });
  const res = NextResponse.json({ user: result.user, csrf: result.csrf });
  res.headers.append("Set-Cookie", serialize(sessionCookie(result.token)));
  return res;
});
