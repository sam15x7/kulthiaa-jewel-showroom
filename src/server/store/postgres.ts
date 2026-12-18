import "server-only";
import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import { GENESIS_HASH, chainHash, verifyChain } from "../audit-chain";
import { uuid } from "../crypto";
import { getDb, schema as s } from "../db/client";
import type { AuditEntry, CollectionCover, GoldRate, Lookbook, Role, SessionRecord, Store, StoredProduct, User } from "../types";
import type { Booking, KarigarOrder } from "@/lib/types";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

function toUser(r: typeof s.users.$inferSelect): User {
  return { ...r, lockedUntil: r.lockedUntil ? r.lockedUntil.getTime() : null, createdAt: r.createdAt.toISOString() };
}
function toSession(r: typeof s.sessions.$inferSelect): SessionRecord {
  return { ...r, createdAt: r.createdAt.toISOString(), lastSeenAt: r.lastSeenAt.toISOString(), expiresAt: r.expiresAt.toISOString() };
}
function toProduct(r: typeof s.products.$inferSelect): StoredProduct {
  const p: StoredProduct = {
    id: r.id,
    sku: r.sku,
    slug: r.slug,
    name: r.name,
    category: r.category,
    collection: r.collection as StoredProduct["collection"],
    collections: (r.collections ?? undefined) as StoredProduct["collections"],
    price: r.price,
    description: r.description ?? undefined,
    specs: (r.specs ?? undefined) as StoredProduct["specs"],
    images: r.images as StoredProduct["images"],
    certificate: (r.certificate ?? undefined) as StoredProduct["certificate"],
    hold: (r.hold ?? undefined) as StoredProduct["hold"],
    status: r.status as StoredProduct["status"],
    statusTouched: r.statusTouched,
    igiCertNo: r.igiCertNo,
    huid: r.huid,
    notes: r.notes,
    published: r.published,
    archived: r.archived,
    custom: r.custom || undefined,
    sourceUrl: r.sourceUrl ?? undefined,
    skuDerived: r.skuDerived ?? undefined,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
  return p;
}
function fromProduct(p: StoredProduct): typeof s.products.$inferInsert {
  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    category: p.category,
    collection: p.collection,
    collections: p.collections ?? null,
    price: p.price,
    description: p.description ?? null,
    specs: (p.specs ?? null) as Record<string, unknown> | null,
    images: p.images,
    certificate: (p.certificate ?? null) as Record<string, unknown> | null,
    hold: (p.hold ?? null) as Record<string, unknown> | null,
    status: p.status,
    statusTouched: p.statusTouched,
    igiCertNo: p.igiCertNo ?? "",
    huid: p.huid ?? "",
    notes: p.notes ?? "",
    published: p.published,
    archived: p.archived,
    custom: Boolean(p.custom),
    sourceUrl: p.sourceUrl ?? null,
    skuDerived: p.skuDerived ?? null,
    createdAt: new Date(p.createdAt),
    updatedAt: new Date(p.updatedAt),
  };
}
function toRate(r: typeof s.goldRates.$inferSelect): GoldRate {
  return { id: r.id, purity: r.purity as GoldRate["purity"], ratePerG: r.ratePerG, effectiveAt: r.effectiveAt.toISOString(), createdBy: r.createdBy, sample: r.sample || undefined };
}
function toLookbook(r: typeof s.lookbooks.$inferSelect): Lookbook {
  return { ...r, expiresAt: r.expiresAt.toISOString(), createdAt: r.createdAt.toISOString(), revokedAt: iso(r.revokedAt) };
}
function toAudit(r: typeof s.auditLog.$inferSelect): AuditEntry {
  return { ...r, at: r.at.toISOString(), role: r.role as AuditEntry["role"], before: r.before ?? null, after: r.after ?? null };
}

export function createPostgresStore(): Store {
  const db = getDb();

  return {
    kind: "postgres",

    async getUserByUsername(username) {
      const [r] = await db.select().from(s.users).where(eq(s.users.username, username.toLowerCase())).limit(1);
      return r ? toUser(r) : null;
    },
    async getUserById(id) {
      const [r] = await db.select().from(s.users).where(eq(s.users.id, id)).limit(1);
      return r ? toUser(r) : null;
    },
    async listUsers() {
      return (await db.select().from(s.users).orderBy(s.users.createdAt)).map(toUser);
    },
    async createUser(input) {
      const [r] = await db
        .insert(s.users)
        .values({ id: uuid(), ...input, username: input.username.toLowerCase() })
        .returning();
      return toUser(r);
    },
    async updateUser(id, patch) {
      const { lockedUntil, createdAt, role, ...rest } = patch;
      void createdAt;
      const set: Partial<typeof s.users.$inferInsert> = { ...rest };
      if (role) set.role = role as Role;
      if (lockedUntil !== undefined) set.lockedUntil = lockedUntil === null ? null : new Date(lockedUntil);
      if (Object.keys(set).length === 0) return this.getUserById(id);
      const [r] = await db.update(s.users).set(set).where(eq(s.users.id, id)).returning();
      return r ? toUser(r) : null;
    },
    async deleteUser(id) {
      const r = await db.delete(s.users).where(eq(s.users.id, id)).returning({ id: s.users.id });
      return r.length > 0;
    },
    async createSession(rec) {
      const [r] = await db
        .insert(s.sessions)
        .values({ id: uuid(), ...rec, createdAt: new Date(rec.createdAt), lastSeenAt: new Date(rec.lastSeenAt), expiresAt: new Date(rec.expiresAt) })
        .returning();
      return toSession(r);
    },
    async getSessionByHash(tokenHash) {
      const [r] = await db.select().from(s.sessions).where(eq(s.sessions.tokenHash, tokenHash)).limit(1);
      return r ? toSession(r) : null;
    },
    async touchSession(id, lastSeenAt, expiresAt) {
      await db.update(s.sessions).set({ lastSeenAt: new Date(lastSeenAt), expiresAt: new Date(expiresAt) }).where(eq(s.sessions.id, id));
    },
    async deleteSession(id) {
      await db.delete(s.sessions).where(eq(s.sessions.id, id));
    },
    async deleteSessionsForUser(userId, exceptId) {
      const where = exceptId ? and(eq(s.sessions.userId, userId), ne(s.sessions.id, exceptId)) : eq(s.sessions.userId, userId);
      const r = await db.delete(s.sessions).where(where).returning({ id: s.sessions.id });
      return r.length;
    },
    async countSessionsForUser(userId) {
      const [r] = await db.select({ n: count() }).from(s.sessions).where(eq(s.sessions.userId, userId));
      return Number(r?.n ?? 0);
    },

    async listProducts() {
      return (await db.select().from(s.products)).map(toProduct);
    },
    async getProductById(id) {
      const [r] = await db.select().from(s.products).where(eq(s.products.id, id)).limit(1);
      return r ? toProduct(r) : null;
    },
    async getProductBySlug(slug) {
      const [r] = await db.select().from(s.products).where(eq(s.products.slug, slug)).limit(1);
      return r ? toProduct(r) : null;
    },
    async saveProduct(p) {
      const row = fromProduct(p);
      const { id, ...rest } = row;
      void id;
      const [r] = await db.insert(s.products).values(row).onConflictDoUpdate({ target: s.products.id, set: rest }).returning();
      return toProduct(r);
    },
    async deleteProduct(id) {
      const r = await db.delete(s.products).where(eq(s.products.id, id)).returning({ id: s.products.id });
      return r.length > 0;
    },
    async applyRepricing(changes, newRates) {
      await db.transaction(async (tx) => {
        const at = new Date();
        for (const c of changes) {
          const [cur] = await tx.select({ specs: s.products.specs }).from(s.products).where(eq(s.products.id, c.id)).for("update");
          if (!cur) throw new Error("A piece in the repricing no longer exists.");
          const specs = c.breakup ? { ...(cur.specs ?? {}), breakup: c.breakup } : cur.specs;
          await tx.update(s.products).set({ price: c.price, specs, updatedAt: at }).where(eq(s.products.id, c.id));
        }
        if (newRates.length) {
          await tx.insert(s.goldRates).values(
            newRates.map((r) => ({ id: r.id, purity: r.purity, ratePerG: r.ratePerG, effectiveAt: new Date(r.effectiveAt), createdBy: r.createdBy, sample: Boolean(r.sample) })),
          );
        }
      });
    },
    async listCovers() {
      return (await db.select().from(s.collectionCovers)).map((r) => ({
        slug: r.slug as CollectionCover["slug"],
        cover: (r.cover ?? undefined) as CollectionCover["cover"],
        banner: (r.banner ?? undefined) as CollectionCover["banner"],
        updatedAt: r.updatedAt.toISOString(),
      }));
    },
    async saveCover(c) {
      const values = { slug: c.slug, cover: (c.cover ?? null) as Record<string, unknown> | null, banner: (c.banner ?? null) as Record<string, unknown> | null, updatedAt: new Date(c.updatedAt) };
      await db.insert(s.collectionCovers).values(values).onConflictDoUpdate({ target: s.collectionCovers.slug, set: { cover: values.cover, banner: values.banner, updatedAt: values.updatedAt } });
    },

    async listGoldRates() {
      return (await db.select().from(s.goldRates).orderBy(s.goldRates.effectiveAt)).map(toRate);
    },
    async createLookbook(l) {
      const [r] = await db
        .insert(s.lookbooks)
        .values({ ...l, expiresAt: new Date(l.expiresAt), createdAt: new Date(l.createdAt), revokedAt: l.revokedAt ? new Date(l.revokedAt) : null })
        .returning();
      return toLookbook(r);
    },
    async getLookbookByHash(tokenHash) {
      const [r] = await db.select().from(s.lookbooks).where(eq(s.lookbooks.tokenHash, tokenHash)).limit(1);
      return r ? toLookbook(r) : null;
    },
    async listLookbooks() {
      return (await db.select().from(s.lookbooks).orderBy(desc(s.lookbooks.createdAt))).map(toLookbook);
    },
    async updateLookbook(id, patch) {
      const { expiresAt, createdAt, revokedAt, ...rest } = patch;
      const set: Partial<typeof s.lookbooks.$inferInsert> = { ...rest };
      if (expiresAt) set.expiresAt = new Date(expiresAt);
      if (createdAt) set.createdAt = new Date(createdAt);
      if (revokedAt !== undefined) set.revokedAt = revokedAt ? new Date(revokedAt) : null;
      if (Object.keys(set).length) await db.update(s.lookbooks).set(set).where(eq(s.lookbooks.id, id));
    },

    async listBookings() {
      const rows = await db.select().from(s.bookings).orderBy(desc(s.bookings.createdAt));
      return rows.map((r) => r.data as unknown as Booking);
    },
    async getBooking(id) {
      const [r] = await db.select().from(s.bookings).where(eq(s.bookings.id, id)).limit(1);
      return r ? (r.data as unknown as Booking) : null;
    },
    async saveBooking(b) {
      const values = { id: b.id, ref: b.ref, status: b.status, createdAt: new Date(b.createdAt), data: b as unknown as Record<string, unknown> };
      await db.insert(s.bookings).values(values).onConflictDoUpdate({ target: s.bookings.id, set: { status: values.status, data: values.data } });
      return b;
    },
    async listOrders() {
      const rows = await db.select().from(s.orders);
      return rows.map((r) => r.data as unknown as KarigarOrder);
    },
    async saveOrder(o) {
      const values = { id: o.id, ref: o.ref, stage: o.stage, data: o as unknown as Record<string, unknown> };
      await db.insert(s.orders).values(values).onConflictDoUpdate({ target: s.orders.id, set: { stage: values.stage, data: values.data } });
      return o;
    },

    async appendAudit(e) {
      return db.transaction(async (tx) => {
        // One writer at a time, so the chain never forks.
        await tx.execute(sql`select pg_advisory_xact_lock(727001)`);
        const [last] = await tx.select({ hash: s.auditLog.hash }).from(s.auditLog).orderBy(desc(s.auditLog.id)).limit(1);
        const prevHash = last?.hash ?? GENESIS_HASH;
        const base = { ...e, at: new Date().toISOString() };
        const hash = chainHash(prevHash, base);
        const [r] = await tx
          .insert(s.auditLog)
          .values({ ...base, at: new Date(base.at), before: base.before ?? null, after: base.after ?? null, prevHash, hash })
          .returning();
        return toAudit(r);
      });
    },
    async listAudit(limit, offset) {
      const rows = await db.select().from(s.auditLog).orderBy(desc(s.auditLog.id)).limit(limit).offset(offset);
      const [t] = await db.select({ n: count() }).from(s.auditLog);
      return { rows: rows.map(toAudit), total: Number(t?.n ?? 0) };
    },
    async verifyAuditChain() {
      const rows = (await db.select().from(s.auditLog).orderBy(s.auditLog.id)).map(toAudit);
      return verifyChain(rows);
    },
  };
}
