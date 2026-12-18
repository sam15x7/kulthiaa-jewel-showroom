import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { collectionName } from "@/lib/collections";
import { SITE } from "@/lib/site";
import type { Booking } from "@/lib/types";
import { HSN, GST_RATE, gstSplit } from "./pricing";
import { getMemoryPublic } from "./storage";
import type { StoredProduct } from "./types";

const INK = rgb(0.043, 0.039, 0.035);
const GOLD = rgb(0.71, 0.58, 0.357);
const MUTED = rgb(0.42, 0.39, 0.345);
const LINE = rgb(0.86, 0.83, 0.78);

const inr = (n: number) => `INR ${n.toLocaleString("en-IN")}`;
const W = 595.28;
const H = 841.89;
const M = 48;

async function loadPhoto(p: StoredProduct, origin: string): Promise<Buffer | null> {
  const src = p.images[0]?.src;
  if (!src) return null;
  try {
    let raw: Buffer | null = null;
    if (src.startsWith("/api/media/")) raw = getMemoryPublic(decodeURIComponent(src.slice("/api/media/".length)))?.bytes ?? null;
    else if (src.startsWith("/")) {
      raw = await readFile(path.join(process.cwd(), "public", src)).catch(() => null);
      if (!raw) raw = Buffer.from(await (await fetch(`${origin}${src}`)).arrayBuffer());
    } else if (/^https:\/\//.test(src)) raw = Buffer.from(await (await fetch(src, { signal: AbortSignal.timeout(8000) })).arrayBuffer());
    if (!raw) return null;
    return await sharp(raw).resize({ width: 700, height: 700, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer();
  } catch {
    return null;
  }
}

function spaced(s: string) {
  return s.split("").join(" ");
}

function letterhead(page: PDFPage, serif: PDFFont, sans: PDFFont, title: string, ref: string) {
  page.drawText("K U L T H I A A   J E W E L", { x: M, y: H - 62, size: 17, font: serif, color: INK });
  page.drawText(spaced("PVT LTD").toUpperCase(), { x: M, y: H - 78, size: 6.5, font: sans, color: GOLD });
  const right = `${SITE.address.line1}, ${SITE.address.line2}`;
  const right2 = `${SITE.address.city} ${SITE.address.pin}  |  ${SITE.phones[1].display}  |  ${SITE.email}`;
  page.drawText(right, { x: W - M - sans.widthOfTextAtSize(right, 7), y: H - 56, size: 7, font: sans, color: MUTED });
  page.drawText(right2, { x: W - M - sans.widthOfTextAtSize(right2, 7), y: H - 67, size: 7, font: sans, color: MUTED });
  page.drawLine({ start: { x: M, y: H - 92 }, end: { x: W - M, y: H - 92 }, thickness: 0.6, color: GOLD });
  page.drawText(title.toUpperCase(), { x: M, y: H - 116, size: 8, font: sans, color: INK });
  const d = `${ref}  |  ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}`;
  page.drawText(d, { x: W - M - sans.widthOfTextAtSize(d, 8), y: H - 116, size: 8, font: sans, color: MUTED });
}

function row(page: PDFPage, sans: PDFFont, bold: PDFFont, x: number, y: number, w: number, label: string, value: string, strong = false) {
  page.drawText(label, { x, y, size: 7.5, font: sans, color: MUTED });
  page.drawText(value, { x: x + w - (strong ? bold : sans).widthOfTextAtSize(value, 8.5), y, size: 8.5, font: strong ? bold : sans, color: INK });
  page.drawLine({ start: { x, y: y - 5 }, end: { x: x + w, y: y - 5 }, thickness: 0.3, color: LINE });
}

/** One piece: photo left, specification ledger right, then the GST breakup. Returns the y below the block. */
async function pieceBlock(doc: PDFDocument, page: PDFPage, fonts: { serif: PDFFont; sans: PDFFont; bold: PDFFont }, p: StoredProduct, top: number, origin: string): Promise<number> {
  const { serif, sans, bold } = fonts;
  const photo = await loadPhoto(p, origin);
  const boxW = 190;
  const boxH = 210;
  page.drawRectangle({ x: M, y: top - boxH, width: boxW, height: boxH, borderColor: LINE, borderWidth: 0.5, color: rgb(0.97, 0.957, 0.933) });
  if (photo) {
    const img = await doc.embedJpg(photo);
    const s = Math.min((boxW - 24) / img.width, (boxH - 24) / img.height);
    page.drawImage(img, { x: M + (boxW - img.width * s) / 2, y: top - boxH + (boxH - img.height * s) / 2, width: img.width * s, height: img.height * s });
  } else page.drawText("Photograph on request", { x: M + 40, y: top - boxH / 2, size: 8, font: sans, color: MUTED });

  const x = M + boxW + 26;
  const w = W - M - x;
  page.drawText(p.name, { x, y: top - 14, size: 16, font: serif, color: INK });
  page.drawText(`${p.sku}  |  ${collectionName(p.collection)}`, { x, y: top - 30, size: 8, font: sans, color: GOLD });
  const specs = p.specs ?? {};
  let y = top - 56;
  const ledger: Array<[string, string]> = [
    ["Metal", specs.goldPurity ? `${specs.goldPurity} gold` : "Gold, purity confirmed at viewing"],
    ["Gold weight", specs.goldWeightG ? `${specs.goldWeightG} g` : "Confirmed at viewing"],
    ["Gross weight", specs.grossWeightG ? `${specs.grossWeightG} g` : "Confirmed at viewing"],
    ["Diamond / stones", specs.diamondCt ? `${specs.diamondCt} ct` : "None listed"],
    ["Certificate", p.igiCertNo && !/^IGI-SAMPLE/i.test(p.igiCertNo) ? `IGI ${p.igiCertNo}` : "Report shared at viewing"],
    ["BIS hallmark HUID", p.huid || "Shared at viewing"],
    ["HSN code", HSN],
  ];
  for (const [l, v] of ledger) {
    row(page, sans, bold, x, y, w, l, v);
    y -= 17;
  }
  y -= 6;
  const b = specs.breakup;
  const g = gstSplit(p.price);
  const lines: Array<[string, number, boolean?]> = b?.subtotal != null && b.gst != null
    ? [
        ...(b.gold != null ? ([["Gold value", b.gold]] as Array<[string, number]>) : []),
        ...(b.diamond ? ([["Diamond value", b.diamond]] as Array<[string, number]>) : []),
        ...(b.stone ? ([["Stone value", b.stone]] as Array<[string, number]>) : []),
        ...(b.making ? ([["Making charges", b.making]] as Array<[string, number]>) : []),
        ["Subtotal", b.subtotal],
        [`GST @ ${b.gstRate ?? GST_RATE}%`, b.gst],
      ]
    : [["Taxable value (indicative)", g.subtotal], [`GST @ ${g.rate}%`, g.gst]];
  for (const [l, v] of lines) {
    row(page, sans, bold, x, y, w, l, inr(v));
    y -= 17;
  }
  row(page, sans, bold, x, y, w, "Estimated total", inr(p.price), true);
  return Math.min(top - boxH, y - 5) - 22;
}

const FOOT = "Indicative estimate. Final price depends on the day's gold rate, the weights on the piece and the invoice. GST at 3% on jewellery (HSN 7113). Valid for 7 days. Certificate and HUID details are shared at the viewing.";

function footer(page: PDFPage, sans: PDFFont) {
  page.drawLine({ start: { x: M, y: 60 }, end: { x: W - M, y: 60 }, thickness: 0.4, color: LINE });
  const words = FOOT.split(" ");
  let line = "";
  let y = 48;
  for (const w of words) {
    if (sans.widthOfTextAtSize(`${line} ${w}`, 6.8) > W - 2 * M) {
      page.drawText(line, { x: M, y, size: 6.8, font: sans, color: MUTED });
      y -= 9;
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  page.drawText(line, { x: M, y, size: 6.8, font: sans, color: MUTED });
}

export async function buildDossier(opts: { title: string; ref: string; pieces: StoredProduct[]; booking?: Booking; origin: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${opts.title} ${opts.ref}`);
  doc.setAuthor("Kulthiaa Jewel Pvt Ltd");
  doc.setCreator("Kulthiaa Jewel Vault");
  const fonts = { serif: await doc.embedFont(StandardFonts.TimesRoman), sans: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };

  let page = doc.addPage([W, H]);
  letterhead(page, fonts.serif, fonts.sans, opts.title, opts.ref);
  let y = H - 146;
  if (opts.booking) {
    const b = opts.booking;
    const lines = [
      `Prepared for ${b.name}  |  ${b.phone}`,
      `${b.mode === "video" ? "WhatsApp video consultation" : "Private viewing at 3 Pretoria Street"}: ${b.date}, ${b.time} IST${b.clientZone ? ` (${b.clientZone})` : ""}`,
      `Occasion: ${b.occasion}${b.notes ? `  |  ${b.notes}` : ""}`,
    ];
    for (const l of lines) {
      page.drawText(l, { x: M, y, size: 8.5, font: fonts.sans, color: INK });
      y -= 13;
    }
    y -= 14;
  }
  let total = 0;
  for (const p of opts.pieces) {
    if (y - 250 < 90) {
      footer(page, fonts.sans);
      page = doc.addPage([W, H]);
      letterhead(page, fonts.serif, fonts.sans, opts.title, opts.ref);
      y = H - 146;
    }
    y = await pieceBlock(doc, page, fonts, p, y, opts.origin);
    total += p.price;
  }
  if (opts.pieces.length > 1) {
    if (y < 120) {
      footer(page, fonts.sans);
      page = doc.addPage([W, H]);
      letterhead(page, fonts.serif, fonts.sans, opts.title, opts.ref);
      y = H - 146;
    }
    row(page, fonts.sans, fonts.bold, M, y, W - 2 * M, `Combined estimate, ${opts.pieces.length} pieces`, inr(total), true);
  }
  footer(page, fonts.sans);
  return doc.save();
}
