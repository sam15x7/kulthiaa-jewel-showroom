import { route } from "@/server/api";
import { toPublicUser } from "@/server/auth";
import { env } from "@/server/env";

export const GET = route({ role: "SALON_STAFF" }, async ({ auth, store }) => ({
  user: toPublicUser(auth!.user),
  csrf: auth!.csrf,
  demo: env.demo,
  sessions: await store.countSessionsForUser(auth!.user.id),
  expiresAt: auth!.session.expiresAt,
}));
