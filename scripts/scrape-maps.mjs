#!/usr/bin/env node
/**
 * Look for public showroom photographs on Google Maps and import up to six of them.
 *
 *   node scripts/scrape-maps.mjs [--query "Kulthiaa Jewel 3 Pretoria Street Kolkata"] [--max 6]
 *                                [--timeout 90000] [--fallback-only]
 *
 * It drives a plain headless Chromium the way a visitor would: open the Maps search, open the
 * matching place, read the photo URLs the panel shows, request each at up to 2400 px
 * (lh3/lh5.googleusercontent.com, "=s2400"; Google never upscales, so a smaller original comes back as is)
 * and validate it.
 *
 * It does NOT try to get past blocks. No stealth plugins, no CAPTCHA solving, no rotating
 * addresses. If Maps refuses, the network policy blocks a host, or the page layout is not what the
 * script expects, it prints a clear warning and falls back to editorial crops of the imagery
 * already imported from kulthiaajewel.com (scripts/scrape-site.mjs), so the site never ships an
 * empty showroom gallery or a hotlinked image.
 *
 * Output: public/images/showroom/*.jpg and src/data/showroom.json.
 *
 * Rights: photographs on a Maps listing belong to whoever uploaded them (often customers). They
 * are fine for a private concept demo. Replace them with the showroom's own photography before
 * any public launch.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SELF), "..");

if (!process.env.NODE_USE_ENV_PROXY && !process.env.KJ_SCRAPE_CHILD && (process.env.HTTPS_PROXY || process.env.https_proxy)) {
  const r = spawnSync(process.execPath, [SELF, ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", KJ_SCRAPE_CHILD: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(r.status ?? 1);
}

const require = createRequire(path.join(ROOT, "package.json"));
const sharp = require("sharp");
const loadPlaywright = () => {
  for (const id of ["playwright", "/opt/node-tools/node_modules/playwright"]) {
    try {
      return createRequire(import.meta.url)(id);
    } catch {
      /* try the next location */
    }
  }
  throw new Error("Playwright is not installed. It is only needed for this script.");
};

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const QUERY = opt("query", "Kulthiaa Jewel 3 Pretoria Street Kolkata");
const MAX = Number(opt("max", "6"));
const TIMEOUT = Number(opt("timeout", "90000"));
const FALLBACK_ONLY = args.includes("--fallback-only");
const SHOTS = path.join(ROOT, "node_modules", ".cache", "kj-scrape", "maps");
const OUT_DIR = path.join(ROOT, "public", "images", "showroom");
const DATA = path.join(ROOT, "src", "data", "showroom.json");
const PLACE = path.join(ROOT, "src", "data", "place.json");

const MIN_BYTES = 5 * 1024;
const MIN_SHORT_SIDE = 400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

const banner = (msg) => console.log(`\n${msg}`);
const warn = (msg) => console.warn(`\n!!  WARNING: ${msg}`);

/* ---------------- Google Maps ---------------- */

/** "...=w408-h306-k-no" -> "...=s1200". Only place photographs; profile avatars are skipped. */
function toHiRes(url) {
  const u = url.replace(/^http:/, "https:");
  if (!/^https:\/\/lh\d\.googleusercontent\.com\//.test(u)) return null;
  if (/\/a(-|\/)/.test(new URL(u).pathname)) return null; // user avatars
  return u.replace(/=[^=/]*$/, "") + "=s2400";
}

/** Name, address, phone, website and weekly opening hours as the listing shows them. */
async function readFacts(page) {
  const text = async (sel) => ((await page.locator(sel).first().textContent().catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
  const facts = {
    name: await text("h1"),
    address: await text('button[data-item-id="address"]'),
    phone: await text('button[data-item-id^="phone"]'),
    website: await text('a[data-item-id="authority"]'),
    category: await text('button[jsaction*="category"]'),
    hours: [],
  };
  const row = page.locator('[data-item-id="oh"], [aria-label*="Show open hours"], [aria-label*="open hours"]').first();
  if ((await row.count()) > 0) {
    await row.click().catch(() => {});
    await sleep(1200);
  }
  const tables = await page.evaluate(() =>
    [...document.querySelectorAll("table")].map((t) => [...t.rows].map((r) => [...r.cells].map((c) => (c.innerText ?? "").replace(/\s+/g, " ").trim()))),
  );
  const week = tables.find((t) => t.some((r) => /^(mon|tues|wednes|thurs|fri|satur|sun)day$/i.test(r[0] ?? "")));
  if (week) facts.hours = week.filter((r) => r.length >= 2).map((r) => ({ day: r[0].trim(), hours: r.slice(1).join(" ").replace(/\s+/g, " ").trim() }));
  facts.source = "Google Maps listing, read " + new Date().toISOString().slice(0, 10);
  return facts;
}

async function tryMaps() {
  const { chromium } = loadPlaywright();
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({
    headless: true,
    proxy: proxy ? { server: proxy, bypass: "localhost,127.0.0.1" } : undefined,
  });
  const failed = new Map(); // host -> reason
  const notes = [];
  try {
    const context = await browser.newContext({ locale: "en-IN", viewport: { width: 1360, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    page.on("requestfailed", (req) => {
      try {
        failed.set(new URL(req.url()).host, req.failure()?.errorText ?? "failed");
      } catch {
        /* ignore */
      }
    });
    page.on("response", (res) => {
      if (res.status() === 403 || res.status() === 429) {
        try {
          failed.set(new URL(res.url()).host, `HTTP ${res.status()}`);
        } catch {
          /* ignore */
        }
      }
    });

    await fs.mkdir(SHOTS, { recursive: true });
    const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) }).catch(() => {});

    await page.goto(`https://www.google.com/maps/search/${encodeURIComponent(QUERY)}?hl=en`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await sleep(2500);

    // A visible consent dialog is answered with the privacy-preserving button, like a visitor would.
    for (const name of [/reject all/i, /accept all/i]) {
      const btn = page.getByRole("button", { name }).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click().catch(() => {});
        notes.push("answered a consent dialog");
        await sleep(2500);
        break;
      }
    }

    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await shot("1-search");

    const url = page.url();
    if (/\/sorry\/|recaptcha|captcha/i.test(url) || (await page.locator("text=/unusual traffic|not a robot/i").count()) > 0) {
      return { photos: [], reason: "Google asked for a CAPTCHA / unusual-traffic check, which this script does not try to bypass", failed, notes, facts: null };
    }

    // Open the place if the search showed a list of results.
    const first = page.locator('a[href*="/maps/place/"]').filter({ hasText: /kulthia/i }).first();
    if ((await first.count()) > 0) {
      await first.click().catch(() => {});
      await sleep(3500);
    } else if ((await page.locator('a[href*="/maps/place/"]').count()) > 0) {
      notes.push("results listed no place named Kulthiaa; opening the first result");
      await page.locator('a[href*="/maps/place/"]').first().click().catch(() => {});
      await sleep(3500);
    }
    await shot("2-place");

    const title = (await page.locator("h1").first().textContent().catch(() => "")) ?? "";
    notes.push(`place panel heading: "${title.trim()}"`);
    if (!/kulthia/i.test(title)) {
      return { photos: [], reason: `Maps did not show a place called Kulthiaa (heading was "${title.trim()}")`, failed, notes, facts: null };
    }

    const found = new Map();
    const harvest = async () => {
      const urls = await page.evaluate(() => {
        const out = new Set();
        for (const img of document.querySelectorAll("img[src]")) out.add(img.src);
        for (const el of document.querySelectorAll("[style*='background-image']")) {
          const m = /url\(["']?([^"')]+)/.exec(el.getAttribute("style") ?? "");
          if (m) out.add(m[1]);
        }
        return [...out];
      });
      for (const u of urls) {
        const hi = toHiRes(u);
        if (hi && !found.has(hi)) found.set(hi, u);
      }
    };
    await harvest();

    // Scroll the place panel, which loads more photographs as it goes, and read them each time.
    for (let i = 0; i < 6; i++) {
      await page.mouse.move(280, 600);
      await page.mouse.wheel(0, 800);
      await sleep(900);
      await harvest();
    }
    // Open the photo gallery for more, if the listing has one.
    const photosTab = page.locator('button[aria-label^="Photos"], button[role="tab"]:has-text("Photos")').first();
    if ((await photosTab.count()) > 0) {
      await photosTab.click().catch(() => {});
      await sleep(2500);
      await harvest();
      for (let i = 0; i < 4 && found.size < MAX * 3; i++) {
        await page.mouse.move(300, 500);
        await page.mouse.wheel(0, 900);
        await sleep(900);
        await harvest();
      }
      await shot("3-photos");
    }
    await page.mouse.move(280, 400);
    await page.mouse.wheel(0, -6000);
    await sleep(600);
    const facts = await readFacts(page);
    await shot("4-facts");
    notes.push(`${found.size} candidate photo URL(s) found in the panel`);
    return { photos: [...found.keys()], reason: found.size ? "" : "the place panel showed no public photographs", failed, notes, facts };
  } finally {
    await browser.close();
  }
}

async function downloadPhotos(urls) {
  const saved = [];
  const hashes = new Set();
  for (const url of urls) {
    if (saved.length >= MAX) break;
    try {
      const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; KulthiaaConceptBuilder/1.0)" }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) {
        console.warn(`  skipped (HTTP ${res.status}): ${url.slice(0, 80)}...`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < MIN_BYTES) {
        console.warn(`  skipped (only ${buf.length} bytes)`);
        continue;
      }
      const meta = await sharp(buf, { failOn: "error" }).metadata();
      if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < MIN_SHORT_SIDE) {
        console.warn(`  skipped (${meta.width}x${meta.height} is too small)`);
        continue;
      }
      const digest = sha(buf);
      if (hashes.has(digest)) continue;
      hashes.add(digest);
      const n = saved.length + 1;
      const out = await sharp(buf).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true, progressive: true }).toBuffer({ resolveWithObject: true });
      const file = `maps-${n}.jpg`;
      await fs.writeFile(path.join(OUT_DIR, file), out.data);
      saved.push({
        src: `/images/showroom/${file}`,
        width: out.info.width,
        height: out.info.height,
        alt: n === 1
          ? "The Kulthiaa Jewel showroom entrance on Pretoria Street: illuminated signage, an amber lattice wall and display windows either side of glass doors"
          : `A photograph of the Kulthiaa Jewel showroom (${n}), from its public Google Maps listing`,
        source: "google-maps",
        credit: "Photograph from the public Google Maps listing. Rights stay with the contributor.",
        sourceUrl: url,
      });
      console.log(`  saved ${file} (${out.info.width}x${out.info.height})`);
    } catch (err) {
      console.warn(`  skipped: ${err.message}`);
    }
  }
  return saved;
}

/* ---------------- fallback: editorial crops of kulthiaajewel.com imagery ---------------- */

/** Regions are in pixels of the 1920 x 753 slider banners imported by scrape-site.mjs. */
const FALLBACK = [
  { from: "couture.jpg", name: "editorial-1", region: { left: 820, top: 0, width: 1100, height: 753 }, focal: "50% 45%", alt: "A diamond necklace and chandelier earrings on midnight blue, from the Kulthiaa Jewel slider" },
  { from: "bridal.jpg", name: "editorial-2", region: { left: 560, top: 0, width: 800, height: 600 }, focal: "50% 40%", alt: "The centre of a multi-strand diamond necklace on black, from the Kulthiaa Jewel slider" },
  { from: "evening.jpg", name: "editorial-3", region: { left: 80, top: 160, width: 820, height: 460 }, focal: "50% 50%", alt: "A diamond flower cocktail ring in rose gold, from the Kulthiaa Jewel slider" },
  { from: "evening.jpg", name: "editorial-4", region: { left: 940, top: 160, width: 920, height: 460 }, focal: "50% 50%", alt: "Rose gold and diamond clip earrings, from the Kulthiaa Jewel slider" },
];

async function writeFallback() {
  const out = [];
  for (const f of FALLBACK) {
    const src = path.join(ROOT, "public", "images", "hero", f.from);
    let meta;
    try {
      meta = await sharp(src).metadata();
    } catch {
      console.warn(`  cannot read ${f.from}; run scripts/scrape-site.mjs first`);
      continue;
    }
    // Scale the region if the banner is not the size it was designed against.
    const kx = meta.width / 1920;
    const ky = meta.height / 753;
    const region = {
      left: Math.round(f.region.left * kx),
      top: Math.round(f.region.top * ky),
      width: Math.min(meta.width, Math.round(f.region.width * kx)),
      height: Math.min(meta.height, Math.round(f.region.height * ky)),
    };
    region.left = Math.min(region.left, meta.width - region.width);
    region.top = Math.min(region.top, meta.height - region.height);
    const res = await sharp(src).extract(region).jpeg({ quality: 90, mozjpeg: true, progressive: true }).toBuffer({ resolveWithObject: true });
    const file = `${f.name}.jpg`;
    await fs.writeFile(path.join(OUT_DIR, file), res.data);
    out.push({
      src: `/images/showroom/${file}`,
      width: res.info.width,
      height: res.info.height,
      alt: f.alt,
      source: "kulthiaajewel.com",
      credit: "Kulthiaa Jewel",
      focal: f.focal,
    });
    console.log(`  wrote ${file} (${res.info.width}x${res.info.height}) from ${f.from}`);
  }
  return out;
}

/* ---------------- main ---------------- */

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Start clean so a retry never leaves stale files behind.
  for (const f of await fs.readdir(OUT_DIR)) if (/^(maps|editorial)-\d+\.jpg$/.test(f)) await fs.rm(path.join(OUT_DIR, f));

  let images = [];
  let status = "";

  if (!FALLBACK_ONLY) {
    banner(`Google Maps: searching for "${QUERY}"`);
    try {
      const { photos, reason, failed, notes, facts } = await Promise.race([
        tryMaps(),
        new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out after ${TIMEOUT / 1000}s`)), TIMEOUT)),
      ]);
      for (const n of notes) console.log(`  - ${n}`);
      if (facts) {
        console.log(`  - listing facts: ${facts.name} | ${facts.address} | ${facts.phone} | ${facts.website} | hours rows: ${facts.hours.length}`);
        await fs.writeFile(PLACE, JSON.stringify(facts, null, 2) + "\n");
      }
      if (failed.size) {
        console.log("  - requests that did not complete:");
        for (const [host, why] of failed) console.log(`      ${host}  (${why})`);
      }
      if (photos.length) {
        console.log(`  downloading up to ${MAX} of ${photos.length} candidates`);
        images = await downloadPhotos(photos);
        if (images.length === 0) status = "Maps listed photographs but none could be downloaded and validated";
      } else {
        status = reason || "no photographs found";
      }
    } catch (err) {
      status = `Maps could not be read: ${err.message}`;
    }
  } else {
    status = "skipped on request (--fallback-only)";
  }

  if (images.length === 0) {
    warn(`No Google Maps photographs were imported: ${status}.`);
    console.warn("    Falling back to editorial crops of imagery from kulthiaajewel.com. They show the jewellery, not the showroom interior.");
    console.warn("    Replace public/images/showroom/ and src/data/showroom.json with the showroom's own photographs before launch.");
    banner("Writing the fallback gallery");
    images = await writeFallback();
  } else if (images.length < 3) {
    console.log(`\nNote: the Maps listing has only ${images.length} public photograph(s). The site shows ${images.length === 1 ? "it" : "them"} on its own rather than padding the gallery with jewellery shots.`);
  }

  if (images.length === 0) throw new Error("No showroom images could be produced.");
  await fs.writeFile(DATA, JSON.stringify(images, null, 2) + "\n");
  const bySource = images.reduce((m, i) => ({ ...m, [i.source]: (m[i.source] ?? 0) + 1 }), {});
  banner(`Wrote ${images.length} showroom image(s) to src/data/showroom.json: ${Object.entries(bySource).map(([k, v]) => `${v} from ${k}`).join(", ")}`);
}

main().catch((err) => {
  console.error("\nShowroom import failed:", err.message);
  process.exit(1);
});
