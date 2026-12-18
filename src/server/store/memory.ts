import "server-only";
import { GENESIS_HASH, chainHash, verifyChain } from "../audit-chain";
import { uuid } from "../crypto";
import { revokeDemoSession, revokeDemoUserSessions } from "../demo-session";
import type { AuditEntry, CollectionCover, GoldRate, Lookbook, SessionRecord, Store, StoredProduct, User } from "../types";
import type { Booking, KarigarOrder } from "@/lib/types";

/** Demo-mode persistence: plain Maps in server memory. Resets when the server instance restarts. */
export function createMemoryStore(): Store {
  const users = new Map<string, User>();
  const sessions = new Map<string, SessionRecord>();
  const products = new Map<string, StoredProduct>();
  const covers = new Map<string, CollectionCover>();
  let rates: GoldRate[] = [];
  const lookbooks = new Map<string, Lookbook>();
  const bookings = new Map<string, Booking>();
  const orders = new Map<string, KarigarOrder>();
  const audit: AuditEntry[] = [];
  let auditSeq = 0;
  const clone = <T,>(v: T): T => structuredClone(v);

  return {
    kind: "memory",

    async getUserByUsername(username) {
      const q = username.toLowerCase();
      for (const u of users.values()) if (u.username.toLowerCase() === q) return clone(u);
      return null;
    },
    async getUserById(id) {
      const u = users.get(id);
      return u ? clone(u) : null;
    },
    async listUsers() {
      return [...users.values()].map(clone).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async createUser(input) {
      const u: User = { ...input, id: uuid(), createdAt: new Date().toISOString(), failedAttempts: 0, lockedUntil: null, disabled: false, totpEnabled: false, totpSecretEnc: null };
      users.set(u.id, u);
      return clone(u);
    },
    async updateUser(id, patch) {
      const u = users.get(id);
      if (!u) return null;
      Object.assign(u, patch);
      return clone(u);
    },
    async deleteUser(id) {
      for (const [sid, s] of sessions) if (s.userId === id) sessions.delete(sid);
      return users.delete(id);
    },
    async createSession(s) {
      const rec: SessionRecord = { ...s, id: s.id ?? uuid() };
      sessions.set(rec.id, rec);
      return clone(rec);
    },
    async getSessionByHash(tokenHash) {
      for (const s of sessions.values()) if (s.tokenHash === tokenHash) return clone(s);
      return null;
    },
    async touchSession(id, lastSeenAt, expiresAt) {
      const s = sessions.get(id);
      if (s) Object.assign(s, { lastSeenAt, expiresAt });
    },
    async deleteSession(id) {
      revokeDemoSession(id);
      sessions.delete(id);
    },
    async deleteSessionsForUser(userId, exceptId) {
      revokeDemoUserSessions(userId, exceptId);
      let n = 0;
      for (const [id, s] of sessions) {
        if (s.userId === userId && id !== exceptId) {
          sessions.delete(id);
          n++;
        }
      }
      return n;
    },
    async countSessionsForUser(userId) {
      return [...sessions.values()].filter((s) => s.userId === userId).length;
    },

    async listProducts() {
      return [...products.values()].map(clone);
    },
    async getProductById(id) {
      const p = products.get(id);
      return p ? clone(p) : null;
    },
    async getProductBySlug(slug) {
      for (const p of products.values()) if (p.slug === slug) return clone(p);
      return null;
    },
    async saveProduct(p) {
      products.set(p.id, clone(p));
      return clone(p);
    },
    async deleteProduct(id) {
      return products.delete(id);
    },
    async applyRepricing(changes, newRates) {
      // Validate everything first, then apply: all or nothing.
      for (const c of changes) if (!products.has(c.id)) throw new Error("A piece in the repricing no longer exists.");
      const at = new Date().toISOString();
      for (const c of changes) {
        const p = products.get(c.id)!;
        p.price = c.price;
        if (c.breakup) p.specs = { ...p.specs, breakup: c.breakup };
        p.updatedAt = at;
      }
      rates = [...rates, ...newRates.map(clone)];
    },
    async listCovers() {
      return [...covers.values()].map(clone);
    },
    async saveCover(c) {
      covers.set(c.slug, clone(c));
    },

    async listGoldRates() {
      return rates.map(clone);
    },
    async createLookbook(l) {
      lookbooks.set(l.id, clone(l));
      return clone(l);
    },
    async getLookbookByHash(tokenHash) {
      for (const l of lookbooks.values()) if (l.tokenHash === tokenHash) return clone(l);
      return null;
    },
    async listLookbooks() {
      return [...lookbooks.values()].map(clone).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async updateLookbook(id, patch) {
      const l = lookbooks.get(id);
      if (l) Object.assign(l, patch);
    },

    async listBookings() {
      return [...bookings.values()].map(clone).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getBooking(id) {
      const b = bookings.get(id);
      return b ? clone(b) : null;
    },
    async saveBooking(b) {
      bookings.set(b.id, clone(b));
      return clone(b);
    },
    async listOrders() {
      return [...orders.values()].map(clone);
    },
    async saveOrder(o) {
      orders.set(o.id, clone(o));
      return clone(o);
    },

    async appendAudit(e) {
      const prevHash = audit.at(-1)?.hash ?? GENESIS_HASH;
      const base = { ...e, at: new Date().toISOString() };
      const row: AuditEntry = { ...base, id: ++auditSeq, prevHash, hash: chainHash(prevHash, base) };
      audit.push(row);
      return clone(row);
    },
    async listAudit(limit, offset) {
      const newestFirst = [...audit].reverse();
      return { rows: newestFirst.slice(offset, offset + limit).map(clone), total: audit.length };
    },
    async verifyAuditChain() {
      return verifyChain(audit);
    },
  };
}
