import { NextResponse, type NextRequest } from "next/server";

/**
 * First line of defence for the vault. It only checks that a session cookie is present and well-formed, so the
 * obvious cases (no cookie) are turned away before any page or handler runs. It cannot see the database, so it
 * never decides that a session is valid: requireSession() in every admin handler and getAuth() in the admin layout
 * do that, and they refuse an unknown, expired or revoked token even if this check let it through.
 */
const COOKIE = "__Host-kj_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE)?.value;
  const wellFormed = Boolean(token && /^(d\.)?[A-Za-z0-9_.-]{32,160}$/.test(token));
  if (wellFormed) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to continue.", code: "unauthenticated" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  return NextResponse.redirect(url, { status: 307, headers: { "Cache-Control": "no-store" } });
}

export const config = {
  matcher: ["/admin", "/admin/((?!login).*)", "/api/admin/:path*", "/api/upload", "/api/auth/logout", "/api/auth/logout-all", "/api/auth/session", "/api/auth/totp", "/api/auth/password"],
};
