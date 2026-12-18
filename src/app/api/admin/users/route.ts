import { route } from "@/server/api";
import { ApiError, toPublicUser } from "@/server/auth";
import { hashPassword, passwordPolicyError } from "@/server/password";
import { userInput } from "@/server/schemas";

export const GET = route({ role: "DIRECTOR" }, async ({ store }) => ({ users: (await store.listUsers()).map(toPublicUser) }));

export const POST = route({ role: "DIRECTOR", body: userInput }, async ({ body, store, audit }) => {
  const problem = passwordPolicyError(body.password);
  if (problem) throw new ApiError(400, problem, "weak_password");
  if (await store.getUserByUsername(body.username)) throw new ApiError(409, "That username is taken.", "duplicate");
  const u = await store.createUser({ username: body.username, displayName: body.displayName, role: body.role, passwordHash: await hashPassword(body.password) });
  await audit("user.create", "user", u.username, null, { role: u.role });
  return { user: toPublicUser(u) };
});
