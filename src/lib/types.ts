export type CollectionSlug = "diamond" | "ishwaraa-gold" | "taraash-polki" | "kundan" | "signature-bridal";

export interface ProductImage {
  /** Local path under /public (for example /images/products/n-2557-1.jpg) or a /api/media or blob URL for uploaded photos. */
  src: string;
  /** Storage key of an uploaded photo. Absent for the bundled seed photography. */
  key?: string;
  width: number;
  height: number;
  alt?: string;
  /** Backdrop colour sampled from the photograph's edges, as a CSS hex value. Lets the panel behind the photo match it exactly. */
  bg?: string;
  /** "dark" for black studio backdrops, "light" for white ones. */
  tone?: "dark" | "light";
}

/** Figures published on the official product page. */
export interface ProductSpecs {
  /** Gross weight in grams. */
  grossWeightG?: number;
  /** Gold weight in grams. */
  goldWeightG?: number;
  /** For example "14K". */
  goldPurity?: string;
  /** Total diamond weight in carats. */
  diamondCt?: number;
  /** Price breakup as published, in whole rupees. Present only when it adds up to the price. */
  breakup?: {
    gold?: number;
    diamond?: number;
    stone?: number;
    making?: number;
    /** Total before GST. */
    subtotal?: number;
    gst?: number;
    /** GST rate in percent. */
    gstRate?: number;
  };
}

export interface Product {
  sku: string;
  /** URL-safe, unique. Used in /piece/[slug]. */
  slug: string;
  /** Display name, for example "Diamond necklace". The SKU is shown separately. */
  name: string;
  /** Necklace, Bracelet, Earrings, Rings or Bridal (plus any extra category found on the source site). */
  category: string;
  /** The collection shown first: the most specific one the piece belongs to. */
  collection: CollectionSlug;
  /** Every collection the official site lists the piece under. Includes `collection`. */
  collections?: CollectionSlug[];
  /** Price in INR, whole rupees. */
  price: number;
  images: ProductImage[];
  description?: string;
  /** Weights, purity and price breakup from the official product page. */
  specs?: ProductSpecs;
  sourceUrl?: string;
  /** True when the official site shows no SKU and the reference was derived from the type and the site's product id. */
  skuDerived?: boolean;
  /** True for SKUs added through the admin inventory manager. */
  custom?: boolean;
  /** Database id. Absent on the static seed catalogue. */
  id?: string;
  /** Vault status. Only Reserved for Viewing and Sold are ever shown publicly, and only once a person has set them. */
  status?: InventoryStatus;
  /** Public certification reference (IGI report number). Never a sample value on the public site. */
  igiCertNo?: string;
  /** BIS hallmark HUID, six characters. */
  huid?: string;
  /** Internal only. Stripped from every public response. */
  notes?: string;
  /** Hidden pieces are saved but not shown on the storefront. */
  published?: boolean;
  archived?: boolean;
  /** True when a private IGI/BIS certificate scan is on file. The file itself is never public. */
  hasCertificate?: boolean;
  updatedAt?: string;
}

export type InventoryStatus = "In Vault" | "On Display" | "Reserved for Viewing" | "Sold";

export const INVENTORY_STATUSES: InventoryStatus[] = ["In Vault", "On Display", "Reserved for Viewing", "Sold"];

export interface InventoryRecord {
  status: InventoryStatus;
  /** Gold weight in grams. */
  goldWeightG: number | null;
  /** Total diamond weight in carats. */
  diamondCt: number | null;
  igiCertNo: string;
  notes: string;
  /** True once a person changed this record in this browser. Sample defaults are never shown on the storefront. */
  touched: boolean;
  /** Booking that reserved this piece, so cancelling the booking can release it. */
  reservedBy?: string;
  /** Status to go back to when a reservation is released. */
  prevStatus?: InventoryStatus;
  /** Owner-edited price in INR. When set it replaces the catalogue price in this browser. */
  priceOverride?: number;
  updatedAt?: string;
}

export interface InventoryState {
  records: Record<string, Partial<InventoryRecord>>;
  custom: Product[];
}

export type BookingMode = "showroom" | "video";
export type BookingStatus = "requested" | "confirmed" | "rescheduled" | "completed" | "cancelled";
export type Occasion = "Bridal" | "Anniversary" | "Investment" | "Other";

export interface BookingEvent {
  at: string;
  text: string;
}

export interface Booking {
  id: string;
  ref: string;
  createdAt: string;
  mode: BookingMode;
  /** IST calendar date, YYYY-MM-DD */
  date: string;
  /** IST wall-clock time, HH:mm */
  time: string;
  /** For video consults: the client's time zone id, for example "Europe/London". */
  clientZone?: string;
  skus: string[];
  name: string;
  phone: string;
  occasion: Occasion;
  notes?: string;
  status: BookingStatus;
  /** True for seeded demo rows. Bookings made on the storefront are never sample. */
  sample?: boolean;
  history: BookingEvent[];
}

export const KARIGAR_STAGES = [
  "Design Approved",
  "Materials Issued",
  "Karigar Setting",
  "IGI/Hallmarking",
  "Ready for Trial",
  "Delivered",
] as const;

export type KarigarStage = (typeof KARIGAR_STAGES)[number];

export interface KarigarOrder {
  id: string;
  ref: string;
  /** First name and initial only. */
  client: string;
  city: string;
  piece: string;
  sku?: string;
  stage: KarigarStage;
  karigar: string;
  /** Promised date, YYYY-MM-DD */
  due: string;
  occasionDate?: string;
  notes?: string;
  sample?: boolean;
  log: BookingEvent[];
}
