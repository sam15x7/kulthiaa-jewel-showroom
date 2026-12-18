import type { Booking, CollectionSlug, InventoryStatus, KarigarOrder, Product, ProductImage, ProductSpecs } from "@/lib/types";

export type Breakup = NonNullable<ProductSpecs["breakup"]>;

export type Role = "DIRECTOR" | "SALON_STAFF";
export const ROLE_LABEL: Record<Role, string> = { DIRECTOR: "Director", SALON_STAFF: "Salon staff" };

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  passwordHash: string;
  /** AES-256-GCM ciphertext of the base32 TOTP secret. Null until two-factor is set up. */
  totpSecretEnc: string | null;
  totpEnabled: boolean;
  failedAttempts: number;
  /** Epoch ms. */
  lockedUntil: number | null;
  disabled: boolean;
  createdAt: string;
}

export type PublicUser = Pick<User, "id" | "username" | "displayName" | "role" | "totpEnabled" | "disabled" | "createdAt">;

export interface SessionRecord {
  id: string;
  userId: string;
  /** SHA-256 of the opaque token. The token itself is never stored. */
  tokenHash: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  ipHash: string;
  userAgent: string;
}

/** A stored piece. Images live inside the record; the certificate scan is private and encrypted at rest. */
export interface StoredProduct extends Product {
  id: string;
  status: InventoryStatus;
  /** True once a person set the status. Until then it is a sample default and never shown publicly. */
  statusTouched: boolean;
  published: boolean;
  archived: boolean;
  certificate?: { key: string; mime: string; bytes: number; uploadedAt: string };
  /** Set while a confirmed booking holds this piece for a viewing. */
  hold?: { bookingId: string; prevStatus: InventoryStatus };
  createdAt: string;
  updatedAt: string;
}

export interface CollectionCover {
  slug: CollectionSlug;
  cover?: ProductImage;
  banner?: ProductImage;
  updatedAt: string;
}

export const PURITIES = ["22K", "18K", "14K"] as const;
export type Purity = (typeof PURITIES)[number];

export interface GoldRate {
  id: string;
  purity: Purity;
  /** INR per gram. */
  ratePerG: number;
  effectiveAt: string;
  createdBy: string;
  /** True for the seeded demonstration rates. */
  sample?: boolean;
}

export interface Lookbook {
  id: string;
  /** SHA-256 of the full token. */
  tokenHash: string;
  clientName: string;
  skus: string[];
  showPrices: boolean;
  /** Argon2id hash of the 4-digit PIN, or null. */
  pinHash: string | null;
  expiresAt: string;
  createdAt: string;
  createdBy: string;
  revokedAt: string | null;
  views: number;
}

export interface AuditEntry {
  id: number;
  at: string;
  actorId: string | null;
  actorName: string;
  role: Role | "ANONYMOUS" | "SYSTEM";
  action: string;
  entity: string;
  entityId: string;
  ipHash: string;
  before: unknown;
  after: unknown;
  prevHash: string;
  hash: string;
}

export type NewAuditEntry = Omit<AuditEntry, "id" | "at" | "prevHash" | "hash">;

export type PublicBooking = Booking;
export type { Booking, KarigarOrder, Product, ProductImage };

/** Everything the application needs from persistence. Two implementations: memory (demo) and Postgres. */
export interface Store {
  readonly kind: "memory" | "postgres";

  // users and sessions
  getUserByUsername(username: string): Promise<User | null>;
  getUserById(id: string): Promise<User | null>;
  listUsers(): Promise<User[]>;
  createUser(u: Omit<User, "id" | "createdAt" | "failedAttempts" | "lockedUntil" | "disabled" | "totpEnabled" | "totpSecretEnc">): Promise<User>;
  updateUser(id: string, patch: Partial<Omit<User, "id">>): Promise<User | null>;
  deleteUser(id: string): Promise<boolean>;
  createSession(s: Omit<SessionRecord, "id"> & { id?: string }): Promise<SessionRecord>;
  getSessionByHash(tokenHash: string): Promise<SessionRecord | null>;
  touchSession(id: string, lastSeenAt: string, expiresAt: string): Promise<void>;
  deleteSession(id: string): Promise<void>;
  deleteSessionsForUser(userId: string, exceptId?: string): Promise<number>;
  countSessionsForUser(userId: string): Promise<number>;

  // catalogue
  listProducts(): Promise<StoredProduct[]>;
  getProductById(id: string): Promise<StoredProduct | null>;
  getProductBySlug(slug: string): Promise<StoredProduct | null>;
  saveProduct(p: StoredProduct): Promise<StoredProduct>;
  deleteProduct(id: string): Promise<boolean>;
  /** Replace many prices in one atomic step, together with the new gold rates. */
  applyRepricing(
    changes: Array<{ id: string; price: number; breakup?: Breakup }>,
    rates: GoldRate[],
  ): Promise<void>;
  listCovers(): Promise<CollectionCover[]>;
  saveCover(c: CollectionCover): Promise<void>;

  // gold
  listGoldRates(): Promise<GoldRate[]>;

  // lookbooks
  createLookbook(l: Lookbook): Promise<Lookbook>;
  getLookbookByHash(tokenHash: string): Promise<Lookbook | null>;
  listLookbooks(): Promise<Lookbook[]>;
  updateLookbook(id: string, patch: Partial<Lookbook>): Promise<void>;

  // bookings and orders
  listBookings(): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking | null>;
  saveBooking(b: Booking): Promise<Booking>;
  listOrders(): Promise<KarigarOrder[]>;
  saveOrder(o: KarigarOrder): Promise<KarigarOrder>;

  // audit (append-only, hash-chained)
  appendAudit(e: NewAuditEntry): Promise<AuditEntry>;
  listAudit(limit: number, offset: number): Promise<{ rows: AuditEntry[]; total: number }>;
  verifyAuditChain(): Promise<{ ok: boolean; checked: number; brokenAt?: number }>;
}
