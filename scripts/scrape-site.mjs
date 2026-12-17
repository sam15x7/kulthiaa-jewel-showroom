#!/usr/bin/env node
/**
 * Import the REAL public catalogue and brand assets from https://kulthiaajewel.com.
 *
 *   node scripts/scrape-site.mjs [--delay 1000] [--no-cache] [--dry-run]
 *
 * What it does
 *  1. Reads the shop listing and every category page the site links to, following
 *     pagination, to learn which products exist and which categories hold them.
 *  2. Opens each product page and reads the title, SKU, INR price, weights and price
 *     breakup, and the gallery image URLs. Parsing is scoped to the real product
 *     block, so the template's "Sample product" quick-view is never read.
 *  3. Downloads product photos, the logo and the three slider banners into
 *     public/images/{products,brand,hero}, validates each (decodable image, at least
 *     5 KB, at least 400 px on the short side, no duplicates) and records provenance.
 *  4. Writes src/data/{products,brand,hero,about}.json and src/data/source-manifest.json.
 *
 * Excluded on purpose: template placeholders ("Office Dress", "Sample product", "$80.00",
 * "SKU: 12345", "Metal Resin"), the template product images under
 * /style/front/images/products/, the broken empty "/uploads/" image, offer banners
 * ("Buy One Get One Free", "20% Off") and the broken <video> tags.
 *
 * It is polite: one request at a time, one second apart, an identifying User-Agent.
 * The site's robots.txt answers with a 404, which means no crawl rules are published.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SELF), "..");

// Node's fetch ignores HTTPS_PROXY unless asked. Re-run once with the switch on when a proxy is set.
if (!process.env.NODE_USE_ENV_PROXY && !process.env.KJ_SCRAPE_CHILD && (process.env.HTTPS_PROXY || process.env.https_proxy)) {
  const r = spawnSync(process.execPath, [SELF, ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", KJ_SCRAPE_CHILD: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(r.status ?? 1);
}

const require = createRequire(path.join(ROOT, "package.json"));
const cheerio = require("cheerio");
const sharp = require("sharp");

/* ---------------- configuration ---------------- */

const BASE = "https://kulthiaajewel.com";
const HOST = "kulthiaajewel.com";
const UA = "Mozilla/5.0 (compatible; KulthiaaConceptBuilder/1.0)";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const DELAY = Number(opt("delay", "1000"));
const DRY = flag("dry-run");
const CACHE_DIR = opt("cache-dir", path.join(ROOT, "node_modules", ".cache", "kj-scrape"));
const USE_CACHE = !flag("no-cache");

const OUT = {
  products: path.join(ROOT, "public", "images", "products"),
  brand: path.join(ROOT, "public", "images", "brand"),
  hero: path.join(ROOT, "public", "images", "hero"),
  data: path.join(ROOT, "src", "data"),
};

/** The site's category ids. Ids 3 and 4 are used twice in its menu (Jadau and Platinum, Signature and Silver); the first label is the real one. */
const CATEGORY_LABEL = {
  1: "Diamond", 2: "Gold", 3: "Jadau", 4: "Signature",
  13: "Necklace", 14: "Earrings", 15: "Rings", 16: "Pendants", 17: "Bangles", 18: "Bracelets", 19: "Accessories",
  20: "Ishwaraa Gold Collection", 21: "Taraash (Polki)", 22: "Kundan",
};
const COLLECTION_BY_CATEGORY_ID = { 1: "diamond", 2: "ishwaraa-gold", 4: "signature-bridal", 20: "ishwaraa-gold", 21: "taraash-polki", 22: "kundan" };
const TYPE_BY_CATEGORY_ID = { 13: "Necklace", 14: "Earrings", 15: "Rings", 16: "Pendants", 17: "Bangles", 18: "Bracelet", 19: "Accessories" };
/** When a piece sits in several collections, the most specific one is its primary. */
const PRIMARY_ORDER = ["taraash-polki", "kundan", "ishwaraa-gold", "signature-bridal", "diamond"];
const TYPE_BY_TITLE = [
  [/^necklace\b/i, "Necklace"], [/^bracelet\b/i, "Bracelet"], [/^ring\b/i, "Rings"], [/^ear\s?rings?\b/i, "Earrings"],
  [/^pendant\b/i, "Pendants"], [/^bangle\b/i, "Bangles"],
];

/** The three slider banners on the home page. The other banners on that page are template offer art and are never imported. */
const HERO_SOURCES = [
  { file: "banner_new.jpg", slug: "couture", alt: "A diamond necklace and chandelier earrings on a midnight-blue backdrop", focal: "78% 50%" },
  { file: "banner_2new.jpg", slug: "evening", alt: "A diamond flower cocktail ring and rose gold and diamond earrings on black", focal: "50% 50%" },
  { file: "Bridal.jpg", slug: "bridal", alt: "A four-strand diamond necklace with long matching earrings on black", focal: "50% 40%" },
];
/** Alt text, written from looking at each photograph. Pieces without an entry fall back to "<name> <SKU>". */
const ALT = {
  "B-0002": "Rose gold bracelet set with diamonds in a leaf pattern, on white",
  "R-6010": "Yellow gold cocktail ring with a cluster of diamond flowers, on white",
  "N-2814": "Two-strand diamond necklace with long drop earrings, on black",
  "N-2782": "Three-strand diamond necklace with a floral clasp and tassel earrings, on black",
  "N-2620": "Diamond collar necklace with ruby accents and matching earrings, on black",
  "N-2661": "V-shaped diamond collar necklace with matching drop earrings, on black",
  "N-2682": "Diamond collar necklace with teardrop motifs and matching earrings, on black",
  "N-2701": "Diamond necklace with a floral pendant drop and matching earrings, on black",
  "N-2557": "Diamond and gold necklace with an emerald drop and matching earrings, on black",
  "N-2654": "Multi-strand diamond collar necklace with drop earrings, on black",
  "N-2646": "Diamond necklace with leaf motifs and ruby accents, with earrings, on black",
  "N-2502": "Diamond and gold collar necklace with matching earrings, on black",
  "N-2784": "Fine diamond line necklace with small drop earrings, on black",
  "N-2540": "Wide diamond collar necklace with a medallion centre and earrings, on black",
  "N-1387": "Diamond necklace with a knot motif and ruby drop, with earrings, on black",
  "N-2699": "Diamond necklace with an emerald teardrop centre and matching earrings, on black",
  "N-2389": "Diamond necklace with a ruby drop and matching earrings, on black",
  "N-2670": "Diamond mesh choker with gold detail and jhumka earrings, on black",
};

const LOGO_URL = `${BASE}/style/front/images/logo/logo3.png`;

const MIN_BYTES = 5 * 1024;
const MIN_SHORT_SIDE = 400;
const MAX_LONG_SIDE = 2400;

const JUNK_TEXT = [/office dress/i, /sample product/i, /\$\s?\d/, /sku:\s*12345/i, /metal resin/i, /denouncing pleasure/i, /buy one get one/i, /\d+%\s*off/i, /get offer for/i];
const JUNK_URL = [/\/style\/front\/images\/products\//i, /\/style\/videos\//i, /\/uploads\/?$/i, /feature-icon/i, /\/banner\/bg-\d+/i];

/* ---------------- helpers ---------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf, algo = "sha256") => createHash(algo).update(buf).digest("hex");
const log = (...a) => console.log(...a);
const warn = (...a) => console.warn("  warning:", ...a);
const warnings = [];
function note(msg) {
  warnings.push(msg);
  warn(msg);
}

let lastRequest = 0;
let requestCount = 0;

async function politeFetch(url, { binary = false } = {}) {
  const u = new URL(url, BASE);
  if (u.hostname !== HOST) throw new Error(`Refusing to fetch outside ${HOST}: ${u.href}`);
  for (let attempt = 0; ; attempt++) {
    const wait = lastRequest + DELAY - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    requestCount++;
    try {
      const res = await fetch(u, {
        headers: { "user-agent": UA, accept: binary ? "image/*,*/*;q=0.8" : "text/html,application/xhtml+xml,*/*;q=0.8" },
        redirect: "follow",
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) {
        if (res.status >= 500 && attempt < 2) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw new Error(`HTTP ${res.status} for ${u.href}`);
      }
      return { buf: Buffer.from(await res.arrayBuffer()), type: res.headers.get("content-type") ?? "", url: res.url };
    } catch (err) {
      if (attempt >= 2) throw err;
      await sleep(1500 * (attempt + 1));
    }
  }
}

async function getHtml(url) {
  const file = path.join(CACHE_DIR, `${sha(url, "sha1")}.html`);
  if (USE_CACHE) {
    try {
      return await fs.readFile(file, "utf8");
    } catch {
      /* not cached yet */
    }
  }
  const { buf } = await politeFetch(url);
  const html = buf.toString("utf8");
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(file, html);
  return html;
}

const clean = (s) => String(s ?? "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
const abs = (href) => new URL(href, BASE + "/").href;
const isJunkUrl = (u) => JUNK_URL.some((re) => re.test(u));
const isJunkText = (t) => JUNK_TEXT.some((re) => re.test(t));
const money = (s) => {
  const n = Number(String(s ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && String(s ?? "").match(/\d/) ? Math.round(n) : undefined;
};
const num = (s) => {
  const m = String(s ?? "").match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : undefined;
};

/* ---------------- crawl: listings and categories ---------------- */

const PRODUCT_HREF = /\/shop\/product\/([^/?#]+)\/(\d+)/;

function productLinks($) {
  const found = new Map();
  $(".product a[href*='/shop/product/']").each((_, el) => {
    const m = ($(el).attr("href") ?? "").match(PRODUCT_HREF);
    if (m) found.set(Number(m[2]), { id: Number(m[2]), slug: m[1], url: abs(`/shop/product/${m[1]}/${m[2]}`) });
  });
  return [...found.values()];
}

/** Follow `first`, then `nextUrl(n)` for n = 2, 3, ... until a page adds no new product. */
async function crawlPages(first, nextUrl) {
  const all = new Map();
  for (let page = 1; page <= 15; page++) {
    const url = page === 1 ? first : nextUrl(page);
    const $ = cheerio.load(await getHtml(url));
    const fresh = productLinks($).filter((p) => !all.has(p.id));
    if (fresh.length === 0) break;
    for (const p of fresh) all.set(p.id, p);
  }
  return [...all.values()];
}

async function discoverCategories() {
  const $ = cheerio.load(await getHtml(`${BASE}/`));
  const seen = new Map();
  $("a[href*='/shop/category/']").each((_, el) => {
    const m = ($(el).attr("href") ?? "").match(/\/shop\/category\/([^/?#]+)\/(\d+)/);
    if (!m) return;
    const id = Number(m[2]);
    // Platinum and Silver reuse the ids of Jadau and Signature, so they point at the same pages. Skip the repeats.
    if (!seen.has(id)) seen.set(id, { id, slug: m[1] });
  });
  return [...seen.values()];
}

/* ---------------- product page ---------------- */

function parseProductPage(html, url) {
  const $ = cheerio.load(html);
  const summary = $(".product-summery").first();
  if (!summary.length) throw new Error(`No .product-summery on ${url}`);

  const title = clean(summary.find("h2.product-title").first().text());
  const price = money(summary.find("#productPrice").attr("value"));

  const rows = {};
  summary.find(".desc-content table tr").each((_, tr) => {
    const cells = $(tr).find("td");
    if (cells.length >= 2) rows[clean($(cells[0]).text()).toLowerCase()] = clean($(cells[1]).text());
  });

  const gallery = [];
  $(".product-details-img .popup-gallery a").each((_, a) => {
    const href = $(a).attr("href");
    if (href) gallery.push(abs(href));
  });
  const images = [...new Set(gallery)];
  return { title, price, rows, images };
}

function buildSpecs(rows) {
  const get = (re) => {
    const key = Object.keys(rows).find((k) => re.test(k));
    return key ? rows[key] : undefined;
  };
  const specs = {};
  const gross = num(get(/^gross/));
  const gold = num(get(/^gold wt|^gold weight/));
  const purity = get(/^gold purity/);
  const dia = num(get(/^diamond wt|^diamond weight/));
  if (gross !== undefined) specs.grossWeightG = gross;
  if (gold !== undefined) specs.goldWeightG = gold;
  if (purity && /^\d{2}\s?k$/i.test(purity)) specs.goldPurity = purity.replace(/\s/g, "").toUpperCase();
  if (dia !== undefined) specs.diamondCt = dia;

  const breakup = {
    gold: money(get(/^gold price/)),
    diamond: money(get(/^diamond price/)),
    stone: money(get(/^stone price/)),
    making: money(get(/^making/)),
    subtotal: money(get(/^total/)),
    gst: money(get(/^gst/)),
  };
  const gstKey = Object.keys(rows).find((k) => /^gst/.test(k));
  const rate = gstKey?.match(/(\d+(?:\.\d+)?)\s*%/);
  if (rate) breakup.gstRate = Number(rate[1]);
  const defined = Object.fromEntries(Object.entries(breakup).filter(([, v]) => v !== undefined));
  if (Object.keys(defined).length) specs.breakup = defined;
  return specs;
}

/* ---------------- images ---------------- */

const usedHashes = new Map();
const manifest = [];

/** Median colour of the four corners, and whether the photograph sits on a dark or a light backdrop. */
async function sampleBackdrop(buf) {
  const N = 64;
  const B = 8;
  const { data } = await sharp(buf).rotate().resize(N, N, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const chans = [[], [], []];
  for (const [x0, y0] of [[0, 0], [N - B, 0], [0, N - B], [N - B, N - B]]) {
    for (let y = y0; y < y0 + B; y++) {
      for (let x = x0; x < x0 + B; x++) {
        const i = (y * N + x) * 3;
        for (let c = 0; c < 3; c++) chans[c].push(data[i + c]);
      }
    }
  }
  const med = chans.map((a) => a.sort((p, q) => p - q)[Math.floor(a.length / 2)]);
  const lum = (0.2126 * med[0] + 0.7152 * med[1] + 0.0722 * med[2]) / 255;
  const hex = "#" + med.map((v) => v.toString(16).padStart(2, "0")).join("");
  return { bg: hex, tone: lum < 0.35 ? "dark" : "light" };
}

async function importImage(url, destDir, baseName, role) {
  if (isJunkUrl(url) || !/\.(jpe?g|png|webp)$/i.test(new URL(url).pathname)) {
    note(`skipped ${url} (placeholder, template or not an image file)`);
    return null;
  }
  const { buf, type } = await politeFetch(url, { binary: true });
  if (buf.length < MIN_BYTES) {
    note(`skipped ${url}: only ${buf.length} bytes`);
    return null;
  }
  let meta;
  try {
    meta = await sharp(buf, { failOn: "error" }).metadata();
  } catch (err) {
    note(`skipped ${url}: not a decodable image (${err.message}), content-type ${type}`);
    return null;
  }
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < MIN_SHORT_SIDE) {
    if (role !== "logo") {
      note(`skipped ${url}: ${meta.width}x${meta.height} is below ${MIN_SHORT_SIDE}px on the short side`);
      return null;
    }
  }
  const digest = sha(buf);
  if (usedHashes.has(digest)) {
    note(`skipped ${url}: identical to ${usedHashes.get(digest)}`);
    return null;
  }

  const format = meta.format; // jpeg | png | webp
  const ext = format === "jpeg" ? "jpg" : format;
  if (!["jpg", "png", "webp"].includes(ext)) {
    note(`skipped ${url}: unsupported format ${format}`);
    return null;
  }

  // Keep the source bytes when they are already web-ready. Otherwise re-encode (rotate, cap the size).
  const oriented = meta.orientation && meta.orientation !== 1;
  const long = Math.max(meta.width, meta.height);
  let out = buf;
  let width = meta.width;
  let height = meta.height;
  let reencoded = false;
  if (oriented || long > MAX_LONG_SIDE || (ext === "jpg" && buf.length > 1_500_000)) {
    let pipe = sharp(buf).rotate().resize({ width: MAX_LONG_SIDE, height: MAX_LONG_SIDE, fit: "inside", withoutEnlargement: true });
    pipe = ext === "png" ? pipe.png({ compressionLevel: 9 }) : ext === "webp" ? pipe.webp({ quality: 88 }) : pipe.jpeg({ quality: 88, mozjpeg: true, progressive: true });
    const res = await pipe.toBuffer({ resolveWithObject: true });
    out = res.data;
    width = res.info.width;
    height = res.info.height;
    reencoded = true;
  }

  const file = `${baseName}.${ext}`;
  const dest = path.join(destDir, file);
  if (!DRY) {
    await fs.mkdir(destDir, { recursive: true });
    await fs.writeFile(dest, out);
  }
  const rel = "/" + path.relative(path.join(ROOT, "public"), dest).split(path.sep).join("/");
  usedHashes.set(digest, rel);
  manifest.push({ file: rel, role, sourceUrl: url, bytes: out.length, sha256: digest, width, height, hasAlpha: Boolean(meta.hasAlpha), reencoded });
  const backdrop = role === "product" ? await sampleBackdrop(out) : {};
  return { src: rel, width, height, hasAlpha: Boolean(meta.hasAlpha), ...backdrop };
}

/* ---------------- main ---------------- */

async function main() {
  log(`Importing from ${BASE} (delay ${DELAY} ms${DRY ? ", dry run" : ""})`);

  // 1. categories + membership
  const cats = await discoverCategories();
  log(`Found ${cats.length} categories in the site menu`);
  const membership = new Map(); // product id -> Set(category id)
  const listing = new Map(); // product id -> {id, slug, url}
  for (const p of await crawlPages(`${BASE}/shop`, (n) => `${BASE}/shop/index/${n}`)) listing.set(p.id, p);
  log(`Shop listing: ${listing.size} products`);
  for (const cat of cats) {
    const products = await crawlPages(`${BASE}/shop/category/${cat.slug}/${cat.id}`, (n) => `${BASE}/shop/category/${cat.slug}/${cat.id}/${n}`);
    for (const p of products) {
      if (!listing.has(p.id)) {
        note(`product ${p.id} (${p.slug}) appears in category ${cat.id} but not in the shop listing; keeping it`);
        listing.set(p.id, p);
      }
      if (!membership.has(p.id)) membership.set(p.id, new Set());
      membership.get(p.id).add(cat.id);
    }
    log(`  ${(CATEGORY_LABEL[cat.id] ?? cat.slug).padEnd(26)} ${String(products.length).padStart(2)} products`);
  }

  // 2. products
  const products = [];
  const ids = [...listing.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const link = listing.get(id);
    const html = await getHtml(link.url);
    let parsed;
    try {
      parsed = parseProductPage(html, link.url);
    } catch (err) {
      note(err.message);
      continue;
    }
    const { title, price, rows, images } = parsed;
    if (!title || isJunkText(title)) {
      note(`skipped product ${id}: unusable title "${title}"`);
      continue;
    }
    if (!price || price < 1000) {
      note(`skipped product ${id} (${title}): no valid price`);
      continue;
    }

    const catIds = [...(membership.get(id) ?? [])].sort((a, b) => a - b);
    const typeFromCat = catIds.map((c) => TYPE_BY_CATEGORY_ID[c]).find(Boolean);
    const typeFromTitle = TYPE_BY_TITLE.find(([re]) => re.test(title))?.[1];
    const category = typeFromCat ?? typeFromTitle ?? "Necklace";
    if (typeFromCat && typeFromTitle && typeFromCat !== typeFromTitle) note(`${title}: category page says ${typeFromCat}, title says ${typeFromTitle}`);

    const codeMatch = title.match(/\b([A-Z]{1,3})\s*[-–]\s*(\d{3,5})\b/i);
    let sku;
    let skuDerived = false;
    if (codeMatch) sku = `${codeMatch[1].toUpperCase()}-${codeMatch[2]}`;
    else {
      // The bracelet has no code on the site. Derive a catalogue reference from its type and site product id.
      sku = `${category[0].toUpperCase()}-${String(id).padStart(4, "0")}`;
      skuDerived = true;
      note(`${title} has no SKU on the site; using catalogue reference ${sku}`);
    }
    const slug = sku.toLowerCase();

    const collections = [...new Set(catIds.map((c) => COLLECTION_BY_CATEGORY_ID[c]).filter(Boolean))];
    if (collections.length === 0) collections.push("diamond");
    collections.sort((a, b) => PRIMARY_ORDER.indexOf(a) - PRIMARY_ORDER.indexOf(b));

    const specs = buildSpecs(rows);
    const typeWord = (typeFromTitle ?? category).replace(/s$/i, "").toLowerCase();
    const bearsDiamonds = (specs.diamondCt ?? 0) > 0;
    const name = `${bearsDiamonds ? "Diamond " : specs.goldPurity ? "Gold " : ""}${typeWord}`.replace(/^./, (c) => c.toUpperCase());

    let description = name;
    if (specs.goldPurity) description += ` in ${specs.goldPurity} gold`;
    if (bearsDiamonds) description += `, set with ${specs.diamondCt} ct of diamonds`;
    description += ".";
    if (specs.goldWeightG !== undefined) description += ` Gold weight ${specs.goldWeightG} g.`;

    // Images (scoped to the product gallery; placeholders and the broken empty "/uploads/" image are dropped)
    const imgs = [];
    for (const url of images) {
      const res = await importImage(url, OUT.products, `${slug}-${imgs.length + 1}`, "product");
      if (!res) continue;
      imgs.push({
        src: res.src,
        width: res.width,
        height: res.height,
        alt: imgs.length === 0 && ALT[sku] ? `${name} ${sku}: ${ALT[sku]}` : `${name} ${sku}${imgs.length ? `, view ${imgs.length + 1}` : ""}`,
        bg: res.bg,
        tone: res.tone,
      });
    }
    if (imgs.length === 0) {
      note(`skipped ${title}: no valid photograph`);
      continue;
    }

    const record = { sku, slug, name, category, collection: collections[0], collections, price, images: imgs, description, specs, sourceUrl: link.url };
    if (skuDerived) record.skuDerived = true;
    if (isJunkText(JSON.stringify(record))) {
      note(`skipped ${sku}: record contains placeholder text`);
      continue;
    }
    // The published price breakup should add up to the price (allowing a few rupees of rounding). Keep it only when it does.
    const b = specs.breakup;
    if (b?.subtotal !== undefined && b?.gst !== undefined && Math.abs(b.subtotal + b.gst - price) > 10) {
      note(`${sku}: breakup ${b.subtotal} + ${b.gst} does not equal price ${price}; dropping the breakup`);
      delete record.specs.breakup;
    }
    products.push(record);
    log(`  ${sku.padEnd(8)} ${String(price).padStart(8)}  ${collections.join("+").padEnd(26)} ${imgs.length} photo(s)`);
  }

  // 3. brand logo
  let logo = null;
  const logoRes = await importImage(LOGO_URL, OUT.brand, "logo", "logo");
  let logoLight = null;
  if (logoRes) {
    logo = { src: logoRes.src, width: logoRes.width, height: logoRes.height, alt: "Kulthiaa Jewel", source: HOST };
    logoLight = await deriveLightLogo(logoRes);
  } else note("logo could not be imported");

  // 4. hero banners (the three real slider images)
  const hero = [];
  for (const h of HERO_SOURCES) {
    const res = await importImage(`${BASE}/style/front/images/banner/${h.file}`, OUT.hero, h.slug, "hero");
    if (res) hero.push({ id: h.slug, src: res.src, width: res.width, height: res.height, alt: h.alt, source: HOST, credit: "Kulthiaa Jewel", focal: h.focal });
  }

  // 5. About copy (the house's own words)
  const about = await readAbout();

  if (products.length === 0) throw new Error("No products were imported. Refusing to write empty data.");

  if (!DRY) {
    await fs.mkdir(OUT.data, { recursive: true });
    const write = (name, data) => fs.writeFile(path.join(OUT.data, name), JSON.stringify(data, null, 2) + "\n");
    await write("products.json", products);
    await write("brand.json", { logo, logoLight });
    await write("hero.json", hero);
    await write("about.json", about);
    await write("source-manifest.json", { source: BASE, scrapedAt: new Date().toISOString(), requests: requestCount, files: manifest });
  }

  log(`\nImported ${products.length} products, ${products.reduce((s, p) => s + p.images.length, 0)} product photos, ${logo ? 1 : 0} logo, ${hero.length} hero banners (${requestCount} requests).`);
  if (warnings.length) {
    log(`\n${warnings.length} note(s):`);
    for (const w of warnings) log(`  - ${w}`);
  }
}

/**
 * The logo is dark grey on a transparent background, which disappears on the dark hero and footer.
 * This writes a copy with the same shape, recoloured ivory, for use on dark surfaces.
 */
async function deriveLightLogo(logoRes) {
  if (!logoRes.hasAlpha) {
    note("logo has no transparency; not deriving a light version");
    return null;
  }
  const src = path.join(ROOT, "public", logoRes.src);
  const { data, info } = await sharp(DRY ? Buffer.alloc(0) : src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }).catch(() => ({ data: null, info: null }));
  if (!data) return null;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 250;
    data[i + 1] = 247;
    data[i + 2] = 242;
  }
  const out = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
  const dest = path.join(OUT.brand, "logo-light.png");
  if (!DRY) await fs.writeFile(dest, out);
  const rel = "/images/brand/logo-light.png";
  manifest.push({ file: rel, role: "logo-derived", sourceUrl: LOGO_URL, bytes: out.length, sha256: sha(out), width: info.width, height: info.height, hasAlpha: true, reencoded: true, note: "Same logo recoloured ivory for dark backgrounds" });
  return { src: rel, width: info.width, height: info.height, alt: "Kulthiaa Jewel", source: HOST };
}

async function readAbout() {
  const html = await getHtml(`${BASE}/pages/about`);
  const $ = cheerio.load(html);
  const h = $("h2").filter((_, e) => /about kulthiaa/i.test($(e).text())).first();
  const paragraphs = [];
  let vision = "";
  let seenVision = false;
  let n = h.next();
  for (let i = 0; i < 8 && n.length; i++, n = n.next()) {
    const tag = n[0].tagName;
    const text = clean(n.text());
    if (tag === "h2") {
      seenVision = /vision/i.test(text);
      continue;
    }
    if (tag === "p" && text && !isJunkText(text)) {
      if (seenVision) vision = text;
      else paragraphs.push(text);
    }
  }
  return { heading: clean(h.text()), paragraphs, vision, source: `${BASE}/pages/about` };
}

main().catch((err) => {
  console.error("\nImport failed:", err.message);
  process.exit(1);
});
