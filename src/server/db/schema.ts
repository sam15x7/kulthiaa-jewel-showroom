import { bigserial, boolean, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role", { enum: ["DIRECTOR", "SALON_STAFF"] }).notNull(),
  passwordHash: text("password_hash").notNull(),
  totpSecretEnc: text("totp_secret_enc"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: ts("locked_until"),
  disabled: boolean("disabled").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("users_username_lower_idx").on(t.username)]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** SHA-256 of the opaque session token. The token is never stored. */
  tokenHash: text("token_hash").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
  ipHash: text("ip_hash").notNull(),
  userAgent: text("user_agent").notNull().default(""),
}, (t) => [uniqueIndex("sessions_token_hash_idx").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]);

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  sku: text("sku").notNull(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  collection: text("collection").notNull(),
  collections: jsonb("collections").$type<string[]>(),
  price: integer("price").notNull(),
  description: text("description"),
  specs: jsonb("specs").$type<Record<string, unknown>>(),
  images: jsonb("images").$type<unknown[]>().notNull().default([]),
  certificate: jsonb("certificate").$type<Record<string, unknown> | null>(),
  hold: jsonb("hold").$type<Record<string, unknown> | null>(),
  status: text("status").notNull().default("In Vault"),
  statusTouched: boolean("status_touched").notNull().default(false),
  igiCertNo: text("igi_cert_no").notNull().default(""),
  huid: text("huid").notNull().default(""),
  notes: text("notes").notNull().default(""),
  published: boolean("published").notNull().default(true),
  archived: boolean("archived").notNull().default(false),
  custom: boolean("custom").notNull().default(false),
  sourceUrl: text("source_url"),
  skuDerived: boolean("sku_derived"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("products_sku_idx").on(t.sku), uniqueIndex("products_slug_idx").on(t.slug), index("products_collection_idx").on(t.collection)]);

export const collectionCovers = pgTable("collection_covers", {
  slug: text("slug").primaryKey(),
  cover: jsonb("cover").$type<Record<string, unknown> | null>(),
  banner: jsonb("banner").$type<Record<string, unknown> | null>(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const goldRates = pgTable("gold_rates", {
  id: text("id").primaryKey(),
  purity: text("purity").notNull(),
  ratePerG: doublePrecision("rate_per_g").notNull(),
  effectiveAt: ts("effective_at").notNull().defaultNow(),
  createdBy: text("created_by").notNull(),
  sample: boolean("sample").notNull().default(false),
}, (t) => [index("gold_rates_purity_idx").on(t.purity, t.effectiveAt)]);

export const lookbooks = pgTable("lookbooks", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull(),
  clientName: text("client_name").notNull(),
  skus: jsonb("skus").$type<string[]>().notNull(),
  showPrices: boolean("show_prices").notNull().default(false),
  pinHash: text("pin_hash"),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  createdBy: text("created_by").notNull(),
  revokedAt: ts("revoked_at"),
  views: integer("views").notNull().default(0),
}, (t) => [uniqueIndex("lookbooks_token_hash_idx").on(t.tokenHash)]);

export const bookings = pgTable("bookings", {
  id: text("id").primaryKey(),
  ref: text("ref").notNull(),
  status: text("status").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
}, (t) => [uniqueIndex("bookings_ref_idx").on(t.ref)]);

export const orders = pgTable("orders", {
  id: text("id").primaryKey(),
  ref: text("ref").notNull(),
  stage: text("stage").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
}, (t) => [uniqueIndex("orders_ref_idx").on(t.ref)]);

/** Append-only. A database trigger (see the migration) rejects UPDATE and DELETE, and every row hashes the one before it. */
export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  at: ts("at").notNull(),
  actorId: text("actor_id"),
  actorName: text("actor_name").notNull(),
  role: text("role").notNull(),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id").notNull(),
  ipHash: text("ip_hash").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  prevHash: text("prev_hash").notNull(),
  hash: text("hash").notNull(),
}, (t) => [index("audit_at_idx").on(t.at)]);
