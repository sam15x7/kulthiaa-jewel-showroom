import { z } from "zod";
import { INVENTORY_STATUSES, KARIGAR_STAGES } from "@/lib/types";
import { PURITIES } from "./types";

export const COLLECTION_SLUGS = ["diamond", "ishwaraa-gold", "taraash-polki", "kundan", "signature-bridal"] as const;
export const zCollection = z.enum(COLLECTION_SLUGS);
export const zStatus = z.enum(INVENTORY_STATUSES as [string, ...string[]]);
export const zPurity = z.enum(PURITIES);

const text = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(1_000_000_000);

const breakup = z
  .object({
    gold: money.optional(),
    diamond: money.optional(),
    stone: money.optional(),
    making: money.optional(),
    subtotal: money.optional(),
    gst: money.optional(),
    gstRate: z.number().min(0).max(28).optional(),
  })
  .strict();

export const productInput = z
  .object({
    sku: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Letters, numbers and - . _ / only"),
    name: text(120).min(2),
    category: text(40).min(2),
    collection: zCollection,
    collections: z.array(zCollection).max(5).optional(),
    price: money.min(1, "Enter the price in rupees"),
    description: text(2000).optional(),
    goldPurity: z.enum(["22K", "18K", "14K", "24K", "9K"]).optional(),
    goldWeightG: z.number().min(0).max(5000).nullable().optional(),
    grossWeightG: z.number().min(0).max(5000).nullable().optional(),
    diamondCt: z.number().min(0).max(1000).nullable().optional(),
    breakup: breakup.optional(),
    igiCertNo: text(40).optional(),
    huid: z.string().trim().toUpperCase().regex(/^([A-Z0-9]{6})?$/, "HUID is six letters or digits").optional(),
    status: zStatus.optional(),
    published: z.boolean().optional(),
    notes: text(2000).optional(),
  })
  .strict();
export type ProductInput = z.infer<typeof productInput>;

export const productPatch = productInput.partial().strict();

export const pricePatch = z.object({ price: money.min(1), reason: text(200).optional() }).strict();
export const statusPatch = z.object({ status: zStatus, notes: text(2000).optional() }).strict();
export const imageOrder = z.object({ order: z.array(z.string().max(200)).min(1).max(6) }).strict();

export const goldRatesInput = z
  .object({
    rates: z.array(z.object({ purity: zPurity, ratePerG: z.number().min(100).max(50_000) }).strict()).min(1).max(3),
  })
  .strict();

export const lookbookInput = z
  .object({
    clientName: text(120).min(2),
    skus: z.array(z.string().min(2).max(32)).min(2).max(8),
    showPrices: z.boolean(),
    days: z.number().int().min(1).max(60),
    pin: z.string().regex(/^\d{4}$/, "A PIN is exactly four digits").optional(),
  })
  .strict();

export const bookingInput = z
  .object({
    mode: z.enum(["showroom", "video"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    clientZone: text(64).optional(),
    skus: z.array(z.string().max(32)).max(8),
    name: text(80).min(2),
    phone: text(24).min(6),
    occasion: z.enum(["Bridal", "Anniversary", "Investment", "Other"]),
    notes: text(500).optional(),
    /** Honeypot: real visitors never see or fill it. */
    website: z.string().max(200).optional(),
  })
  .strict();

export const bookingPatch = z
  .object({
    action: z.enum(["confirm", "reschedule", "complete", "cancel"]),
    holdPieces: z.boolean().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  })
  .strict();

export const orderInput = z
  .object({
    client: text(60).min(2),
    city: text(60).min(2),
    piece: text(200).min(2),
    sku: text(32).optional(),
    karigar: text(60).min(2),
    due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    occasionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: text(500).optional(),
  })
  .strict();

export const orderPatch = z.object({ stage: z.enum(KARIGAR_STAGES), note: text(300).optional() }).strict();

export const loginInput = z.object({ username: z.string().trim().min(1).max(64), password: z.string().min(1).max(256), code: z.string().trim().max(10).optional() }).strict();

export const userInput = z
  .object({
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,32}$/, "3 to 32 letters, numbers . _ -"),
    displayName: text(80).min(2),
    role: z.enum(["DIRECTOR", "SALON_STAFF"]),
    password: z.string().min(12).max(128),
  })
  .strict();

export const userPatch = z.object({ role: z.enum(["DIRECTOR", "SALON_STAFF"]).optional(), disabled: z.boolean().optional(), password: z.string().min(12).max(128).optional(), displayName: text(80).min(2).optional() }).strict();

export const passwordChange = z.object({ current: z.string().min(1).max(256), next: z.string().min(12).max(128) }).strict();
export const totpCode = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();
export const totpDisable = z.object({ password: z.string().min(1).max(256) }).strict();
export const pinInput = z.object({ pin: z.string().regex(/^\d{4}$/) }).strict();
