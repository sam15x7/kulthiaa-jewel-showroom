import { NextResponse } from "next/server";
import { route, serialize } from "@/server/api";
import { sessionCookie } from "@/server/auth";

/** "Sign out all devices": revokes every session of the signed-in user, this one included. */
export const POST = route({ role: "SALON_STAFF" }, async ({ auth, store, audit }) => {
  const n = await store.deleteSessionsForUser(auth!.user.id);
  await audit("session.revoke_all", "user", auth!.user.id, null, { revoked: n });
  const res = NextResponse.json({ revoked: n });
  res.headers.append("Set-Cookie", serialize({ ...sessionCookie("", 0), value: "" }));
  return res;
});
