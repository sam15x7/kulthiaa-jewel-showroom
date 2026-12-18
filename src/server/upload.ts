import "server-only";
import sharp from "sharp";
import { uuid } from "./crypto";

export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_EDGE = 1600;

export class UploadError extends Error {}

export type Detected = "jpeg" | "png" | "webp" | "pdf";

/** Identify a file by its leading bytes only. The filename and the declared Content-Type are never trusted. */
export function sniff(b: Buffer): Detected | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  return null;
}

/** A PDF must open with %PDF- and carry an %%EOF marker near its end, and may not carry active content. */
function checkPdf(b: Buffer) {
  const tail = b.subarray(Math.max(0, b.length - 2048)).toString("latin1");
  if (!tail.includes("%%EOF")) throw new UploadError("That PDF looks damaged. Export it again and retry.");
  const head = b.toString("latin1");
  if (/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b/.test(head)) throw new UploadError("PDFs with scripts or embedded files are not accepted.");
}

export interface ProcessedImage {
  key: string;
  bytes: Buffer;
  mime: "image/webp";
  width: number;
  height: number;
  bg: string;
  tone: "dark" | "light";
}

/**
 * Decode, strip metadata, cap at 1600 px on the long edge and re-encode as WebP. Re-encoding means
 * nothing the uploader embedded (scripts, polyglot payloads, EXIF) survives.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const kind = sniff(input);
  if (kind !== "jpeg" && kind !== "png" && kind !== "webp") throw new UploadError("Photos must be JPEG, PNG or WebP.");
  try {
    const pipeline = sharp(input, { failOn: "error", limitInputPixels: 80_000_000 }).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
    const { data, info } = await pipeline.clone().webp({ quality: 84, effort: 4 }).toBuffer({ resolveWithObject: true });
    // Backdrop colour from the photograph's own edge, so the panel behind it matches exactly.
    const edge = await sharp(data).resize(24, 24, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    const ch = edge.info.channels;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        if (x > 1 && x < 22 && y > 1 && y < 22) continue;
        const i = (y * 24 + x) * ch;
        r += edge.data[i]; g += edge.data[i + 1]; b += edge.data[i + 2]; n++;
      }
    }
    r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return { key: `products/${uuid()}.webp`, bytes: data, mime: "image/webp", width: info.width, height: info.height, bg: hex, tone: lum < 110 ? "dark" : "light" };
  } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError("That image could not be read. Try exporting it again as a JPEG.");
  }
}

export interface ProcessedCertificate {
  key: string;
  bytes: Buffer;
  mime: string;
}

export async function processCertificate(input: Buffer): Promise<ProcessedCertificate> {
  const kind = sniff(input);
  if (kind === "pdf") {
    checkPdf(input);
    return { key: `certificates/${uuid()}.pdf`, bytes: input, mime: "application/pdf" };
  }
  if (kind === "jpeg" || kind === "png" || kind === "webp") {
    const img = await processImage(input);
    // Certificates are documents: keep them legible and store them as JPEG-sized WebP, never public.
    return { key: `certificates/${uuid()}.webp`, bytes: img.bytes, mime: "image/webp" };
  }
  throw new UploadError("Certificates must be a PDF or a JPEG, PNG or WebP scan.");
}
