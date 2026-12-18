import "server-only";
import { hash, verify, type Algorithm } from "@node-rs/argon2";

/** Argon2id is variant 2 (the library exports its enum as a const enum, which isolatedModules cannot read). */
const ARGON2ID = 2 as Algorithm;

/** OWASP-recommended Argon2id parameters. The library draws a fresh random salt for every hash. */
const OPTIONS = { algorithm: ARGON2ID, memoryCost: 65536, timeCost: 3, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}

let dummy: Promise<string> | undefined;
/** Burns the same time as a real check, so an unknown username is indistinguishable from a wrong password. */
export async function verifyDummy(password: string): Promise<void> {
  dummy ??= hashPassword("not-a-real-account-password");
  await verifyPassword(await dummy, password);
}

export function passwordPolicyError(password: string): string | null {
  if (password.length < 12) return "Use at least 12 characters.";
  if (password.length > 128) return "Use at most 128 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Mix upper case, lower case and a number.";
  }
  return null;
}
