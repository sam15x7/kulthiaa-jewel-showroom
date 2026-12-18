#!/usr/bin/env node
/**
 * Derives the home-page hero from the house's own couture banner (public/images/hero/couture.jpg).
 *
 *   node scripts/build-hero.mjs
 *
 * What changes, and nothing else:
 *  - the midnight-blue backdrop is toned to warm obsidian, so the photograph sits on the site's own black;
 *    the stones keep their light and shape and take a faint champagne cast
 *  - the house's logo printed in the lower right is painted out (the header and the opening already carry it)
 *  - the edges are feathered to transparent, so the picture has no seam against the obsidian page, at any width
 *  - the file is capped at 1600 px wide
 * The result is public/images/hero/couture-obsidian.webp (lossy WebP with alpha). The original stays untouched.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "public/images/hero/couture.jpg");
const OUT = path.join(root, "public/images/hero/couture-obsidian.webp");
const W = 1600;

const { data: raw, info } = await sharp(SRC).resize({ width: W }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;

// 1. Paint out the logo. Fill its box with the mean colour of a ring around it, soften, and feather the patch in.
const box = { x0: Math.round(width * 0.835), x1: Math.round(width * 0.975), y0: Math.round(height * 0.77), y1: Math.round(height * 0.955) };
const pad = 26;
let sum = [0, 0, 0];
let n = 0;
for (let y = box.y0 - pad; y < box.y1 + pad; y++) {
  for (let x = box.x0 - pad; x < box.x1 + pad; x++) {
    const inside = x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1;
    if (inside || x < 0 || y < 0 || x >= width || y >= height) continue;
    const i = (y * width + x) * 3;
    sum[0] += raw[i];
    sum[1] += raw[i + 1];
    sum[2] += raw[i + 2];
    n++;
  }
}
const ring = sum.map((v) => Math.round(v / n));
const patch = Buffer.from(raw);
for (let y = box.y0 - 6; y < box.y1 + 6; y++) {
  for (let x = box.x0 - 6; x < box.x1 + 6; x++) {
    const i = (y * width + x) * 3;
    patch[i] = ring[0];
    patch[i + 1] = ring[1];
    patch[i + 2] = ring[2];
  }
}
const softened = await sharp(patch, { raw: { width, height, channels: 3 } }).blur(14).raw().toBuffer();
const feather = (x, y) => {
  const dx = Math.max(box.x0 - 8 - x, 0, x - (box.x1 + 8)) / 34;
  const dy = Math.max(box.y0 - 8 - y, 0, y - (box.y1 + 8)) / 34;
  return Math.max(0, 1 - Math.hypot(dx, dy));
};

// 2. Tone: luminance through a warm ramp, black point lifted off the navy, highlights left alone.
const out = Buffer.alloc(width * height * 4);
const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 3;
    const f = feather(x, y);
    let r = raw[i] * (1 - f) + softened[i] * f;
    let g = raw[i + 1] * (1 - f) + softened[i + 1] * f;
    let b = raw[i + 2] * (1 - f) + softened[i + 2] * f;
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    // Blue-dominant pixels are backdrop and light rays; neutral and bright ones are metal and stone.
    const backdrop = smooth(0.02, 0.1, (b - (r + g) / 2) / 255) * (1 - smooth(0.45, 0.85, lum));
    const warm = Math.pow(Math.max(0, (lum - 0.045) / 0.955), 1.04);
    const tone = [warm * 252, warm * 247, warm * 236];
    r = r * (1 - backdrop) + tone[0] * backdrop;
    g = g * (1 - backdrop) + tone[1] * backdrop;
    b = b * (1 - backdrop) + tone[2] * backdrop;

    // 3. Feather every edge to transparent. Left is long and soft (the headline sits there); the rest are short.
    const u = x / (width - 1);
    const v = y / (height - 1);
    const alpha = smooth(0.02, 0.44, u) * (1 - smooth(0.93, 1, u)) * smooth(0, 0.11, v) * (1 - smooth(0.86, 1, v));
    const o = (y * width + x) * 4;
    out[o] = Math.min(255, Math.max(0, Math.round(r)));
    out[o + 1] = Math.min(255, Math.max(0, Math.round(g)));
    out[o + 2] = Math.min(255, Math.max(0, Math.round(b)));
    out[o + 3] = Math.round(alpha * 255);
  }
}

await sharp(out, { raw: { width, height, channels: 4 } }).webp({ quality: 88, alphaQuality: 90, effort: 5 }).toFile(OUT);
const meta = await sharp(OUT).metadata();
console.log(`Wrote ${path.relative(root, OUT)}  ${meta.width}x${meta.height}  ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB  (logo patch ring colour rgb(${ring.join(",")}))`);
