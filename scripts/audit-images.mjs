#!/usr/bin/env node
/**
 * Image and data audit. Run after any scrape and before every deploy.
 *
 *   node scripts/audit-images.mjs            report only
 *   node scripts/audit-images.mjs --fix      delete corrupt, tiny or duplicate files and drop their references
 *   node scripts/audit-images.mjs --prune    also delete files nothing references
 *   node scripts/audit-images.mjs --allow-fixture   do not fail on catalogue rows that have no sourceUrl
 *
 * Rules (any violation fails the audit, exit code 1):
 *  - every file in public/images is a valid, decodable image and larger than 5 KB
 *  - photographs (products, hero, showroom) are at least 400 px on the short side; logos are exempt
 *  - no duplicate files
 *  - every image path in src/data/*.json exists on disk and is a local /images path (no remote URLs, no hotlinks)
 *  - every catalogue row came from the scrape (has a sourceUrl on the official site) and carries no template junk
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = path.join(root, "public");
const imagesDir = path.join(pub, "images");
const dataDir = path.join(root, "src/data");
const FIX = process.argv.includes("--fix");
const PRUNE = process.argv.includes("--prune");
const ALLOW_FIXTURE = process.argv.includes("--allow-fixture");

const MIN_BYTES = 5 * 1024;
const MIN_SHORT_SIDE = 400;
const BIG_FILE_BYTES = 3 * 1024 * 1024;
const JUNK = [/office dress/i, /sample product/i, /\$\s?80\.00/, /sku:\s*12345/i, /metal resin/i];

const errors = [];
const warnings = [];
const fixed = [];
const fail = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const rel = (file) => "/" + path.relative(pub, file).split(path.sep).join("/");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));
const writeJson = (name, value) => fs.writeFileSync(path.join(dataDir, name), JSON.stringify(value, null, 2) + "\n");

/* ---------------------------------------------------------------- files */
const files = walk(imagesDir).filter((f) => !/\.(json|md|txt)$/i.test(f));
const removed = new Set();

function remove(file, reason) {
  const web = rel(file);
  if (FIX) {
    fs.rmSync(file, { force: true });
    removed.add(web);
    fixed.push(`deleted ${web}: ${reason}`);
  } else {
    fail(`${web}: ${reason}`);
  }
}

const hashes = new Map();
let totalBytes = 0;

for (const file of files.sort()) {
  const web = rel(file);
  const size = fs.statSync(file).size;
  totalBytes += size;
  const isLogo = web.startsWith("/images/brand/");

  if (size < MIN_BYTES) {
    remove(file, `only ${size} bytes (limit ${MIN_BYTES})`);
    continue;
  }

  const buf = fs.readFileSync(file);

  if (file.endsWith(".svg")) {
    if (!/<svg[\s>]/i.test(buf.subarray(0, 2048).toString("utf8"))) remove(file, "not an SVG document");
    continue;
  }

  let meta;
  try {
    meta = await sharp(buf).metadata();
    // Decode fully: a truncated download passes metadata() but fails here.
    await sharp(buf).resize(16, 16, { fit: "inside" }).raw().toBuffer();
  } catch (err) {
    remove(file, `cannot be decoded (${String(err.message).split("\n")[0]})`);
    continue;
  }
  if (!meta.width || !meta.height) {
    remove(file, "has no dimensions");
    continue;
  }
  if (!isLogo && Math.min(meta.width, meta.height) < MIN_SHORT_SIDE) {
    remove(file, `too small (${meta.width}x${meta.height}), thumbnails are not accepted`);
    continue;
  }
  if (size > BIG_FILE_BYTES) warn(`${web}: ${(size / 1048576).toFixed(1)} MB, consider re-encoding smaller`);

  const hash = crypto.createHash("sha1").update(buf).digest("hex");
  const first = hashes.get(hash);
  if (first) remove(file, `duplicate of ${first}`);
  else hashes.set(hash, web);
}

/* ---------------------------------------------------------------- data references */
const survivors = new Set(walk(imagesDir).filter((f) => !/\.(json|md|txt)$/i.test(f)).map(rel));
const referenced = new Set();

function checkSrc(src, where) {
  if (typeof src !== "string" || !src) {
    fail(`${where}: missing image path`);
    return false;
  }
  if (/^(https?:)?\/\//i.test(src)) {
    fail(`${where}: remote image URL ${src} (hotlink)`);
    return false;
  }
  if (!src.startsWith("/images/")) {
    fail(`${where}: ${src} is not under /images/`);
    return false;
  }
  if (removed.has(src) || !survivors.has(src)) {
    if (FIX) return false; // caller drops the reference
    fail(`${where}: ${src} does not exist on disk`);
    return false;
  }
  referenced.add(src);
  return true;
}

// products
let products = [];
try {
  products = readJson("products.json");
} catch (err) {
  fail(`src/data/products.json unreadable: ${err.message}`);
}
if (!Array.isArray(products) || products.length === 0) fail("src/data/products.json has no products");

const seenSku = new Set();
const seenSlug = new Set();
let touchedProducts = false;
for (const p of products) {
  const tag = `product ${p.sku ?? "?"}`;
  if (!p.sku || !p.slug || !p.name || !p.collection || !Number.isFinite(p.price) || p.price <= 0) fail(`${tag}: missing sku, slug, name, collection or a positive INR price`);
  if (seenSku.has(p.sku)) fail(`${tag}: duplicate SKU`);
  if (seenSlug.has(p.slug)) fail(`${tag}: duplicate slug`);
  seenSku.add(p.sku);
  seenSlug.add(p.slug);
  if (!ALLOW_FIXTURE && !(typeof p.sourceUrl === "string" && /^https:\/\/(www\.)?kulthiaajewel\.com\//.test(p.sourceUrl))) {
    fail(`${tag}: no sourceUrl on kulthiaajewel.com. This looks like placeholder data, not a scraped row`);
  }
  const text = [p.name, p.description, p.sku].filter(Boolean).join(" ");
  const junk = JUNK.find((re) => re.test(text));
  if (junk) fail(`${tag}: template junk matched ${junk}`);

  const kept = [];
  for (const [i, img] of (p.images ?? []).entries()) {
    if (checkSrc(img.src, `${tag} image ${i + 1}`)) kept.push(img);
    else if (FIX) {
      touchedProducts = true;
      fixed.push(`dropped missing image ${img.src} from ${p.sku}`);
    }
  }
  if (FIX) p.images = kept;
  if ((p.images ?? []).length === 0) warn(`${tag}: no photograph (the storefront shows a "photograph to follow" plate)`);
}
if (FIX && touchedProducts) writeJson("products.json", products);

// hero and showroom lists
for (const name of ["hero.json", "showroom.json"]) {
  let list = [];
  try {
    list = readJson(name);
  } catch (err) {
    fail(`src/data/${name} unreadable: ${err.message}`);
    continue;
  }
  const kept = list.filter((item, i) => {
    const ok = checkSrc(item.src, `${name} #${i + 1}`);
    if (!ok && FIX) fixed.push(`dropped ${item.src} from ${name}`);
    if (!item.alt) warn(`${name} #${i + 1}: missing alt text`);
    return ok || !FIX;
  });
  if (FIX && kept.length !== list.length) writeJson(name, kept);
}

// brand
try {
  const brand = readJson("brand.json");
  let changed = false;
  for (const key of ["logo", "logoLight"]) {
    if (!brand[key]) continue;
    if (!checkSrc(brand[key].src, `brand.${key}`) && FIX) {
      brand[key] = null;
      changed = true;
    }
  }
  if (!brand.logo) warn("brand.json has no logo: the header falls back to a plain wordmark");
  if (FIX && changed) writeJson("brand.json", brand);
} catch (err) {
  fail(`src/data/brand.json unreadable: ${err.message}`);
}

/* ---------------------------------------------------------------- orphans */
for (const web of [...survivors].sort()) {
  if (referenced.has(web)) continue;
  if (PRUNE) {
    fs.rmSync(path.join(pub, web), { force: true });
    fixed.push(`pruned unreferenced ${web}`);
  } else {
    warn(`${web}: not referenced by any data file (use --prune to delete)`);
  }
}

/* ---------------------------------------------------------------- report */
const mb = (totalBytes / 1048576).toFixed(1);
console.log(`Audited ${files.length} files in public/images (${mb} MB) and ${products.length} catalogue rows.`);
if (totalBytes > 120 * 1048576) warn(`public/images is ${mb} MB. Vercel allows large deployments but builds and uploads slow down; consider downscaling.`);
for (const line of fixed) console.log(`  fixed   ${line}`);
for (const line of warnings) console.log(`  warning ${line}`);
for (const line of errors) console.log(`  ERROR   ${line}`);
console.log(errors.length ? `\nAudit FAILED with ${errors.length} problem${errors.length === 1 ? "" : "s"}.` : "\nAudit passed: every image is valid, local and referenced correctly.");
process.exit(errors.length ? 1 : 0);
