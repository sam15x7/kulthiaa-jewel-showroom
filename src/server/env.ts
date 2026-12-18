import "server-only";

/**
 * Runtime configuration. Everything here is server-only: nothing is read through NEXT_PUBLIC_*,
 * so no secret can reach the browser bundle.
 *
 * Two modes, picked once from the environment:
 *   - production: DATABASE_URL is set. PostgreSQL + object storage + real secrets are required.
 *   - demo:       DATABASE_URL is unset (or DEMO_MODE=true). Everything lives in server memory and the
 *                 login page shows labelled demo accounts, so the pitch preview works with zero env vars.
 */
const e = process.env;

const demoForced = e.DEMO_MODE === "true";
const databaseUrl = e.DATABASE_URL?.trim() ?? "";

export const env = {
  databaseUrl,
  demo: demoForced || databaseUrl === "",
  isProductionBuild: e.NODE_ENV === "production",
  vaultKeyRaw: e.VAULT_ENCRYPTION_KEY?.trim() ?? "",
  blobToken: e.BLOB_READ_WRITE_TOKEN?.trim() ?? "",
  upstashUrl: e.UPSTASH_REDIS_REST_URL?.trim() ?? "",
  upstashToken: e.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "",
  resendKey: e.RESEND_API_KEY?.trim() ?? "",
  mailFrom: e.MAIL_FROM?.trim() || "Kulthiaa Jewel <onboarding@resend.dev>",
  mailTo: e.CONCIERGE_EMAIL?.trim() || "info@kulthiaajewel.com",
  bootstrapUser: e.ADMIN_BOOTSTRAP_USER?.trim() ?? "",
  bootstrapPassword: e.ADMIN_BOOTSTRAP_PASSWORD ?? "",
  /** Optional: replace the built-in demo director login (demo mode only). */
  demoDirectorUser: e.DEMO_DIRECTOR_USER?.trim() ?? "",
  demoDirectorPassword: e.DEMO_DIRECTOR_PASSWORD ?? "",
  siteUrl: (e.SITE_URL?.trim() || "").replace(/\/$/, ""),
} as const;

/** Credentials published on the demo login page. They only exist in demo mode and carry no real access. */
export const DEMO_ACCOUNTS = {
  director: { username: "demo.director", password: "Vault-Demo-2026", label: "Director (full access)" },
  staff: { username: "demo.staff", password: "Salon-Demo-2026", label: "Salon staff (limited)" },
} as const;

export function assertProductionConfig() {
  if (env.demo) return;
  const missing: string[] = [];
  if (!env.vaultKeyRaw) missing.push("VAULT_ENCRYPTION_KEY");
  if (env.isProductionBuild && !env.blobToken) missing.push("BLOB_READ_WRITE_TOKEN");
  if (missing.length) {
    throw new Error(`Production mode needs ${missing.join(", ")}. See .env.example.`);
  }
}
