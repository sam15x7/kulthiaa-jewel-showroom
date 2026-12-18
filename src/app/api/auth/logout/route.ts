import { NextResponse } from "next/server";
import { route, serialize } from "@/server/api";
import { sessionCookie } from "@/server/auth";

export const POST = route({ role: "SALON_STAFF" }, async ({ auth, store, audit }) => {
  await store.deleteSession(auth!.session.id);
  await audit("logout", "session", auth!.session.id);
  const res = NextResponse.json({ ok: true });
  res.headers.append("Set-Cookie", serialize({ ...sessionCookie("", 0), value: "" }));
  return res;
});
