import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../env";
import * as schema from "./schema";

const g = globalThis as unknown as { __kjSql?: ReturnType<typeof postgres> };

export function getDb() {
  if (!env.databaseUrl) throw new Error("DATABASE_URL is not set.");
  // Serverless-friendly: a tiny pool per instance. Use a pooled connection string (for example Neon's -pooler host).
  g.__kjSql ??= postgres(env.databaseUrl, { max: 5, idle_timeout: 20, connect_timeout: 15, prepare: false, ssl: /localhost|127\.0\.0\.1/.test(env.databaseUrl) ? false : "require" });
  return drizzle(g.__kjSql, { schema });
}

export type Db = ReturnType<typeof getDb>;
export { schema };
