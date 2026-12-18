#!/usr/bin/env node
/**
 * Applies the SQL migrations in ./drizzle to DATABASE_URL. A no-op in demo mode (no DATABASE_URL).
 * Runs automatically before `next build`, and can be run by hand: npm run db:migrate
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL?.trim();
if (!url || process.env.DEMO_MODE === "true") {
  console.log("[db] DATABASE_URL not set (or DEMO_MODE=true): demo mode, skipping migrations.");
  process.exit(0);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sql = postgres(url, { max: 1, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require" });
try {
  await migrate(drizzle(sql), { migrationsFolder: path.join(root, "drizzle") });
  console.log("[db] Migrations applied.");
} catch (e) {
  console.error("[db] Migration failed:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await sql.end();
}
