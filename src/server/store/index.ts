import "server-only";
import { env, DEMO_ACCOUNTS, assertProductionConfig } from "../env";
import { hashPassword, passwordPolicyError } from "../password";
import { seedBookings, seedGoldRates, seedOrders, seedProducts } from "../seed";
import type { Store } from "../types";
import { createMemoryStore } from "./memory";

const g = globalThis as unknown as { __kjStore?: Promise<Store> };

async function bootstrapDemo(store: Store) {
  const [director, staff] = await Promise.all([
    hashPassword(env.demoDirectorPassword || DEMO_ACCOUNTS.director.password),
    hashPassword(DEMO_ACCOUNTS.staff.password),
  ]);
  await store.createUser({ username: (env.demoDirectorUser || DEMO_ACCOUNTS.director.username).toLowerCase(), displayName: "Demo Director", role: "DIRECTOR", passwordHash: director });
  await store.createUser({ username: DEMO_ACCOUNTS.staff.username, displayName: "Demo Salon Staff", role: "SALON_STAFF", passwordHash: staff });
  for (const p of seedProducts()) await store.saveProduct(p);
  await store.applyRepricing([], seedGoldRates());
  for (const b of seedBookings()) await store.saveBooking(b);
  for (const o of seedOrders()) await store.saveOrder(o);
}

async function bootstrapProduction(store: Store) {
  if ((await store.listUsers()).length === 0) {
    const weak = env.bootstrapPassword ? passwordPolicyError(env.bootstrapPassword) : null;
    if (weak) throw new Error(`ADMIN_BOOTSTRAP_PASSWORD refused: ${weak}`);
    if (!env.bootstrapUser || !env.bootstrapPassword) {
      console.warn("[vault] No users exist. Set ADMIN_BOOTSTRAP_USER and ADMIN_BOOTSTRAP_PASSWORD once to create the first Director.");
    } else {
      await store.createUser({ username: env.bootstrapUser.toLowerCase(), displayName: "Director", role: "DIRECTOR", passwordHash: await hashPassword(env.bootstrapPassword) });
      await store.appendAudit({ actorId: null, actorName: "system", role: "SYSTEM", action: "user.bootstrap", entity: "user", entityId: env.bootstrapUser.toLowerCase(), ipHash: "-", before: null, after: { role: "DIRECTOR" } });
    }
  }
  if ((await store.listProducts()).length === 0) {
    const real = seedProducts({ realOnly: true });
    for (const p of real) await store.saveProduct(p);
    await store.appendAudit({ actorId: null, actorName: "system", role: "SYSTEM", action: "catalogue.seed", entity: "catalogue", entityId: "seed", ipHash: "-", before: null, after: { pieces: real.length } });
  }
}

async function init(): Promise<Store> {
  if (env.demo) {
    const store = createMemoryStore();
    await bootstrapDemo(store);
    return store;
  }
  assertProductionConfig();
  const { createPostgresStore } = await import("./postgres");
  const store = createPostgresStore();
  await bootstrapProduction(store);
  return store;
}

/** The one store for this server process. Shared across route bundles through globalThis. */
export function getStore(): Promise<Store> {
  return (g.__kjStore ??= init().catch((e) => {
    g.__kjStore = undefined;
    throw e;
  }));
}
