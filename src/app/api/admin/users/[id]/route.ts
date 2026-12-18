import { route } from "@/server/api";
import { ApiError, toPublicUser } from "@/server/auth";
import { hashPassword, passwordPolicyError } from "@/server/password";
import { userPatch } from "@/server/schemas";

type P = { id: string };

async function guardLastDirector(store: import("@/server/types").Store, id: string) {
  const users = await store.listUsers();
  const others = users.filter((u) => u.id !== id && u.role === "DIRECTOR" && !u.disabled);
  if (others.length === 0) throw new ApiError(409, "Keep at least one active Director.", "last_director");
}

export const PATCH = route<typeof userPatch, P>({ role: "DIRECTOR", body: userPatch }, async ({ params, body, store, audit, auth }) => {
  const cur = await store.getUserById(params.id);
  if (!cur) throw new ApiError(404, "That account no longer exists.", "not_found");
  if ((body.disabled === true || body.role === "SALON_STAFF") && cur.role === "DIRECTOR") await guardLastDirector(store, cur.id);
  const patch: Parameters<typeof store.updateUser>[1] = {};
  if (body.role) patch.role = body.role;
  if (body.disabled !== undefined) patch.disabled = body.disabled;
  if (body.displayName) patch.displayName = body.displayName;
  if (body.password) {
    const problem = passwordPolicyError(body.password);
    if (problem) throw new ApiError(400, problem, "weak_password");
    patch.passwordHash = await hashPassword(body.password);
    patch.failedAttempts = 0;
    patch.lockedUntil = null;
  }
  const next = await store.updateUser(cur.id, patch);
  if (body.disabled || body.password || body.role) await store.deleteSessionsForUser(cur.id, cur.id === auth!.user.id ? auth!.session.id : undefined);
  await audit("user.update", "user", cur.username, { role: cur.role, disabled: cur.disabled }, { role: next?.role, disabled: next?.disabled, passwordReset: Boolean(body.password) });
  return { user: toPublicUser(next!) };
});

export const DELETE = route<undefined, P>({ role: "DIRECTOR" }, async ({ params, store, audit, auth }) => {
  const cur = await store.getUserById(params.id);
  if (!cur) throw new ApiError(404, "That account no longer exists.", "not_found");
  if (cur.id === auth!.user.id) throw new ApiError(409, "You cannot delete your own account.", "self");
  if (cur.role === "DIRECTOR") await guardLastDirector(store, cur.id);
  await store.deleteUser(cur.id);
  await audit("user.delete", "user", cur.username, { role: cur.role }, null);
  return { deleted: true };
});
