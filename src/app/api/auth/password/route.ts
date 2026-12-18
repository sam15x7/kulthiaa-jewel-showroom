import { route } from "@/server/api";
import { ApiError, changePassword } from "@/server/auth";
import { passwordPolicyError } from "@/server/password";
import { passwordChange } from "@/server/schemas";

export const PATCH = route({ role: "SALON_STAFF", body: passwordChange }, async ({ auth, body, store, audit }) => {
  const problem = passwordPolicyError(body.next);
  if (problem) throw new ApiError(400, problem, "weak_password");
  if (!(await changePassword(auth!.user, body.current, body.next))) throw new ApiError(403, "Current password is not right.", "bad_password");
  await store.deleteSessionsForUser(auth!.user.id, auth!.session.id);
  await audit("password.change", "user", auth!.user.id);
  return { ok: true };
});
