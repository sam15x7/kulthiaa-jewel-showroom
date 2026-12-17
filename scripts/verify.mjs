#!/usr/bin/env node
/**
 * End-to-end verification for the Kulthiaa Jewel concept.
 *
 *   node scripts/verify.mjs [--base http://localhost:3000] [--out ./verify-out] [--skip-flows]
 *
 * Pass a deployed address with --base to check the live site (use the public production address: Vercel keeps its
 * per-deployment and preview addresses behind a team login). When HTTPS_PROXY is set, as in a sandbox, Node and
 * Chromium are both routed through it.
 *
 * 1. HTTP: every page route, plus every file under public/images/, answers 200 with an image type and real bytes.
 * 2. Browser (Playwright, headless Chromium): every page loads with zero console errors or warnings, zero hydration
 *    problems, zero failed requests, zero requests to any other origin, no broken <img>, and no template junk text.
 * 3. Flows: WhatsApp links carry SKU and price; a viewing booked on the storefront appears in the portal; confirming it
 *    holds the piece; inventory, price and status edits persist and reach the storefront; the karigar board moves cards
 *    and previews a WhatsApp status update; Reset demo data restores the sample set.
 *
 * Exit code 0 only when every check passes.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const BASE = arg("--base", "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(arg("--out", path.join(root, "verify-out")));
const SKIP_FLOWS = args.includes("--skip-flows");
const ORIGIN = new URL(BASE).origin;
const REMOTE = !["localhost", "127.0.0.1", "[::1]"].includes(new URL(BASE).hostname);
const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || "";

// A deployed site is reached through the sandbox proxy, and Node's fetch only uses it when asked. Re-run once with the
// switch on, the same way the scrape scripts do. Nothing changes for a local run or a machine without a proxy.
if (REMOTE && PROXY && !process.env.NODE_USE_ENV_PROXY) {
  const rerun = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(rerun.status ?? 1);
}

fs.mkdirSync(OUT, { recursive: true });

/* ------------------------------------------------------------------ results */
const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
async function check(name, fn) {
  try {
    const detail = await fn();
    record(name, true, typeof detail === "string" ? detail : "");
    return true;
  } catch (err) {
    record(name, false, String(err?.message ?? err).split("\n")[0].slice(0, 300));
    return false;
  }
}
function assert(cond, message) {
  if (!cond) throw new Error(message);
}

/* ------------------------------------------------------------------ data */
const products = JSON.parse(fs.readFileSync(path.join(root, "src/data/products.json"), "utf8"));
const COLLECTIONS = ["diamond", "ishwaraa-gold", "taraash-polki", "kundan", "signature-bridal"];
const JUNK = [/office dress/i, /sample product/i, /\$\s?80\.00/, /sku:\s*12345/i, /metal resin/i];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

/* ------------------------------------------------------------------ 1. HTTP */
async function httpChecks() {
  const pages = [
    "/",
    "/catalog",
    ...COLLECTIONS.map((c) => `/collections/${c}`),
    ...products.map((p) => `/piece/${p.slug}`),
    "/admin",
    "/robots.txt",
    "/icon.svg",
  ];
  const bad = [];
  for (const p of pages) {
    const res = await fetch(BASE + p, { redirect: "manual" }).catch((e) => ({ status: `ERR ${e.message}` }));
    if (res.status !== 200) bad.push(`${p} -> ${res.status}`);
  }
  record(`HTTP 200 for ${pages.length} routes`, bad.length === 0, bad.slice(0, 5).join("; "));

  // With Cache Components the shell streams first, so Next.js keeps status 200 for an unlisted slug and adds a
  // robots noindex tag (see its "Status codes" guide). What matters is that the not-found page renders.
  const missingRes = await fetch(`${BASE}/piece/this-sku-does-not-exist`);
  const missingHtml = await missingRes.text();
  record(
    "Unknown piece renders the not-found page",
    missingHtml.includes("We could not find that page") && /noindex/i.test(missingHtml),
    `status ${missingRes.status}`,
  );

  const files = walk(path.join(root, "public/images")).filter((f) => !f.endsWith(".json") && !f.endsWith(".md") && !f.endsWith(".txt"));
  const failures = [];
  for (const file of files) {
    const rel = path.relative(path.join(root, "public"), file).split(path.sep).join("/");
    const res = await fetch(`${BASE}/${rel}`).catch(() => null);
    const size = fs.statSync(file).size;
    if (!res || res.status !== 200) failures.push(`${rel} -> ${res?.status ?? "no response"}`);
    else {
      const type = res.headers.get("content-type") ?? "";
      const bytes = (await res.arrayBuffer()).byteLength;
      if (!type.startsWith("image/")) failures.push(`${rel} content-type ${type}`);
      else if (bytes < 5 * 1024) failures.push(`${rel} only ${bytes} bytes`);
      else if (bytes !== size) failures.push(`${rel} served ${bytes} bytes, ${size} on disk`);
    }
  }
  record(`public/images: ${files.length} files all served as real images`, files.length > 0 && failures.length === 0, failures.slice(0, 5).join("; ") || (files.length === 0 ? "no images found" : ""));

  // The optimiser path used by next/image must work for a sample of the real files.
  const sample = products.flatMap((p) => p.images.map((i) => i.src)).slice(0, 4);
  const optFails = [];
  for (const src of sample) {
    const res = await fetch(`${BASE}/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`, { headers: { accept: "image/webp,image/*" } });
    if (res.status !== 200 || !(res.headers.get("content-type") ?? "").startsWith("image/")) optFails.push(`${src} -> ${res.status}`);
  }
  record(`next/image optimiser serves ${sample.length} sampled product photos`, sample.length > 0 && optFails.length === 0, optFails.join("; ") || (sample.length === 0 ? "no product images in products.json" : ""));
}

/* ------------------------------------------------------------------ 2. Browser */
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require("playwright");
  } catch {
    return require("/opt/node-tools/node_modules/playwright");
  }
}

function watchPage(page, sink) {
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") sink.console.push(`[${m.type()}] ${m.text().slice(0, 300)}`);
  });
  page.on("pageerror", (e) => sink.console.push(`[pageerror] ${String(e.message).slice(0, 300)}`));
  page.on("requestfailed", (r) => {
    const reason = r.failure()?.errorText ?? "";
    // A navigation away aborts in-flight image requests. That is not a failure of the page.
    if (!/ERR_ABORTED|NS_BINDING_ABORTED/.test(reason)) sink.failed.push(`${r.url()} ${reason}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) sink.failed.push(`${r.url()} -> ${r.status()}`);
  });
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith("http") && u.origin !== ORIGIN) sink.external.push(r.url());
  });
}

async function scrollThrough(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 600) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(250);
}

async function pageChecks(browser) {
  const routes = [
    "/",
    "/catalog",
    ...COLLECTIONS.map((c) => `/collections/${c}`),
    ...products.slice(0, Math.min(products.length, 8)).map((p) => `/piece/${p.slug}`),
    "/admin",
    "/admin#orders",
    "/admin#appointments",
  ];
  for (const viewport of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile, deviceScaleFactor: viewport.deviceScaleFactor ?? 1 });
    for (const route of routes) {
      const sink = { console: [], failed: [], external: [] };
      const page = await ctx.newPage();
      watchPage(page, sink);
      const name = `${viewport.name} ${route}`;
      await check(`Page clean: ${name}`, async () => {
        const res = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 });
        assert(res && res.status() === 200, `HTTP ${res?.status()}`);
        await scrollThrough(page);

        const broken = await page.evaluate(() =>
          [...document.images]
            .filter((img) => img.complete && img.naturalWidth === 0)
            .map((img) => img.currentSrc || img.src)
            .slice(0, 5),
        );
        assert(broken.length === 0, `broken images: ${broken.join(", ")}`);

        const hotlinks = await page.evaluate(() =>
          [...document.querySelectorAll("img, source, video, link[rel=preload][as=image]")]
            .flatMap((el) => [el.getAttribute("src"), el.getAttribute("srcset"), el.getAttribute("href")])
            .filter((v) => v && /(^|[\s,])https?:\/\//.test(v) && !v.includes(location.origin))
            .slice(0, 5),
        );
        assert(hotlinks.length === 0, `external media references: ${hotlinks.join(", ")}`);

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert(overflow <= 1, `page scrolls sideways by ${overflow}px`);

        const videos = await page.evaluate(() => document.querySelectorAll("video").length);
        assert(videos === 0, `${videos} <video> elements`);

        const text = await page.evaluate(() => document.body.innerText);
        const junk = JUNK.find((re) => re.test(text));
        assert(!junk, `template junk text matched ${junk}`);

        const hydration = sink.console.filter((l) => /hydrat|did not match|server rendered HTML/i.test(l));
        assert(hydration.length === 0, `hydration: ${hydration[0]}`);
        assert(sink.console.length === 0, `console: ${sink.console.slice(0, 2).join(" | ")}`);
        assert(sink.failed.length === 0, `requests: ${sink.failed.slice(0, 2).join(" | ")}`);
        assert(sink.external.length === 0, `other origins: ${sink.external.slice(0, 2).join(" | ")}`);
      });
      await page.close();
    }
    await ctx.close();
  }
}

/* Layout can break between the two viewports above (a hero that is wider than a 1280px laptop, say), so sweep widths. */
async function widthSweep(browser) {
  const routes = [
    "/",
    "/catalog",
    "/collections/signature-bridal",
    "/collections/kundan",
    `/piece/${products[0].slug}`,
    "/admin",
    "/admin#orders",
    "/admin#appointments",
  ];
  for (const width of [360, 390, 600, 768, 1024, 1180, 1280, 1366, 1440, 1920]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await check(`No sideways scroll at ${width}px wide (${routes.length} routes)`, async () => {
      const wide = [];
      for (const route of routes) {
        await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 });
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 1) wide.push(`${route} by ${overflow}px`);
      }
      assert(wide.length === 0, wide.join("; "));
    });
    await ctx.close();
  }
}

/* ------------------------------------------------------------------ 3. Flows */
async function flows(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const sink = { console: [], failed: [], external: [] };
  watchPage(page, sink);

  const target = products.find((p) => p.price > 0) ?? products[0];
  const catalogue = [...products].sort((a, b) => b.price - a.price);
  const second = catalogue.find((p) => p.sku !== target.sku);
  const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
  const rupees = (n) => `₹${inr.format(n)}`;
  const shot = async (name) => page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true }).catch(() => {});

  /* --- WhatsApp inquiry carries the exact SKU and price */
  await check("Product page: WhatsApp link carries SKU and price", async () => {
    await page.goto(`${BASE}/piece/${target.slug}`, { waitUntil: "networkidle" });
    const href = await page.getByTestId("whatsapp-inquiry").getAttribute("href");
    assert(href?.startsWith("https://wa.me/919830117725?text="), `href ${href}`);
    const text = decodeURIComponent(href.split("text=")[1]);
    assert(text.includes(target.sku), `text lacks SKU: ${text}`);
    assert(text.includes(rupees(target.price)), `text lacks price ${rupees(target.price)}: ${text}`);
  });

  /* --- Book a viewing from a product page */
  let bookingRef = "";
  const bookingName = "Verify Client";
  await check("Booking: Book private viewing pre-fills the SKU and completes", async () => {
    await page.getByRole("button", { name: "Book private viewing" }).first().click();
    const dialog = page.getByRole("dialog", { name: /viewing/i });
    await dialog.waitFor({ state: "visible" });
    await dialog.getByRole("button", { name: "Continue" }).click(); // showroom is the default format
    await dialog.getByRole("group", { name: "Choose a day" }).locator("button:not([disabled])").first().click();
    await dialog.getByRole("group", { name: "Choose a time" }).locator("button:not([disabled])").first().click();
    await dialog.getByRole("button", { name: "Continue" }).click();
    const attached = await dialog.innerText();
    assert(attached.includes(target.sku), "SKU not attached to the viewing");
    await dialog.getByRole("button", { name: "Continue" }).click();
    await dialog.locator("#client-name").fill(bookingName);
    await dialog.locator("#client-phone").fill("+91 90000 12345");
    await dialog.getByRole("button", { name: "Request viewing" }).last().click();
    await dialog.getByRole("heading", { name: "Request received" }).waitFor({ timeout: 10000 });
    bookingRef = (await dialog.locator("strong.num").first().innerText()).trim();
    assert(/^KJ-/.test(bookingRef), `reference ${bookingRef}`);
    const wa = await dialog.getByRole("link", { name: /Send details on WhatsApp/ }).getAttribute("href");
    assert(wa?.includes(`${encodeURIComponent(target.sku)}`) || decodeURIComponent(wa ?? "").includes(target.sku), "booking WhatsApp text lacks SKU");
    await shot("flow-booking-confirmation");
    await page.keyboard.press("Escape");
  });

  /* --- The booking is in the portal queue straight away */
  await check("Portal: the storefront booking is in the appointments queue", async () => {
    await page.goto(`${BASE}/admin#appointments`, { waitUntil: "networkidle" });
    await page.reload({ waitUntil: "networkidle" });
    const card = page.getByRole("article", { name: new RegExp(bookingName) });
    await card.waitFor({ state: "visible", timeout: 10000 });
    const text = await card.innerText();
    assert(text.includes("From the storefront"), "missing 'From the storefront' tag");
    assert(text.includes(target.sku), "attached SKU missing from the card");
    assert(text.includes("Needs confirmation"), "not in requested state");
    await shot("flow-admin-appointments");
  });

  await check("Portal: confirming holds the piece and prepares the WhatsApp confirmation", async () => {
    const card = page.getByRole("article", { name: new RegExp(bookingName) });
    await card.getByRole("button", { name: "Confirm viewing" }).click();
    const dialog = page.getByRole("dialog", { name: "Confirm viewing" });
    await dialog.waitFor({ state: "visible" });
    await dialog.getByRole("button", { name: "Confirm viewing" }).click();
    await dialog.getByRole("heading", { name: "Viewing confirmed" }).waitFor();
    const href = await dialog.getByRole("link", { name: "Open in WhatsApp" }).getAttribute("href");
    assert(href?.startsWith("https://wa.me/919000012345?text="), `href ${href}`);
    assert(decodeURIComponent(href).includes(bookingRef), "confirmation text lacks the booking reference");
    await dialog.getByRole("button", { name: "Done" }).click();
    // It leaves the "To confirm" list and moves to "Upcoming".
    await page.getByRole("button", { name: /^Upcoming/ }).click();
    const confirmed = page.getByRole("article", { name: new RegExp(bookingName) });
    await confirmed.getByText("Confirmed", { exact: true }).waitFor();
    await confirmed.getByText("Held").first().waitFor();
  });

  await check("Portal: held piece is Reserved for Viewing and the storefront shows it", async () => {
    await page.goto(`${BASE}/admin#inventory`, { waitUntil: "networkidle" });
    const value = await page.getByLabel(`Status of ${target.sku}`).inputValue();
    assert(value === "Reserved for Viewing", `status ${value}`);
    await page.goto(`${BASE}/piece/${target.slug}`, { waitUntil: "networkidle" });
    await page.getByText("Reserved for a viewing").first().waitFor({ timeout: 5000 });
  });

  /* --- Inventory edits persist and reach the storefront */
  await check("Inventory: status change persists across a reload", async () => {
    await page.goto(`${BASE}/admin#inventory`, { waitUntil: "networkidle" });
    await page.getByLabel(`Status of ${second.sku}`).selectOption("Sold");
    await page.reload({ waitUntil: "networkidle" });
    assert((await page.getByLabel(`Status of ${second.sku}`).inputValue()) === "Sold", "status did not persist");
    await page.getByRole("button", { name: "Sold" }).first().click(); // status chip filter
    assert((await page.getByRole("table").getByRole("row").count()) >= 2, "Sold filter shows no rows");
    await page.getByRole("button", { name: "Sold" }).first().click();
  });

  await check("Inventory: a price edit shows on the storefront and can be reverted", async () => {
    const edited = target.price + 100000;
    await page.getByRole("button", { name: `Edit ${second.sku}` }).click();
    const drawer = page.getByRole("dialog", { name: `Edit ${second.sku}` });
    await drawer.locator("#f-price").fill(String(edited));
    await drawer.locator("#f-gold").fill("55.5");
    await drawer.locator("#f-igi").fill("IGI-TEST-000111");
    await drawer.getByRole("button", { name: "Save changes" }).click();
    await page.getByText(rupees(edited)).first().waitFor();
    await page.goto(`${BASE}/piece/${second.slug}`, { waitUntil: "networkidle" });
    await page.getByText(rupees(edited)).first().waitFor({ timeout: 5000 });
    const href = await page.getByTestId("whatsapp-inquiry").getAttribute("href");
    assert(decodeURIComponent(href).includes(rupees(edited)), "WhatsApp message still has the old price");
    await page.goto(`${BASE}/admin#inventory`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: `Edit ${second.sku}` }).click();
    const again = page.getByRole("dialog", { name: `Edit ${second.sku}` });
    assert((await again.locator("#f-gold").inputValue()) === "55.5", "gold weight did not persist");
    await again.getByRole("button", { name: "Use the catalogue price" }).click();
    await again.getByRole("button", { name: "Save changes" }).click();
    await page.getByText(rupees(second.price)).first().waitFor();
  });

  await check("Inventory: add a SKU, then delete it", async () => {
    await page.getByRole("button", { name: "Add SKU" }).click();
    const drawer = page.getByRole("dialog", { name: "Add a SKU" });
    await drawer.locator("#f-sku").fill("t-9001");
    await drawer.locator("#f-name").fill("Verification ring");
    await drawer.locator("#f-price").fill("250000");
    await drawer.getByRole("button", { name: "Add to inventory" }).click();
    await page.getByText("T-9001").first().waitFor();
    await page.getByRole("button", { name: "Edit T-9001" }).click();
    const edit = page.getByRole("dialog", { name: "Edit T-9001" });
    await edit.getByRole("button", { name: "Delete this SKU" }).click();
    await edit.getByRole("button", { name: "Delete SKU" }).click();
    await page.getByText("T-9001").first().waitFor({ state: "detached" });
  });

  /* --- Karigar board */
  await check("Bridal orders: a card advances and the WhatsApp status preview names the order", async () => {
    await page.goto(`${BASE}/admin#orders`, { waitUntil: "networkidle" });
    const column = (name) => page.getByRole("region", { name: new RegExp(`^${name}, `) });
    const before = await column("Design Approved").getByRole("article").count();
    assert(before >= 1, "no sample order at Design Approved");
    await column("Design Approved").getByRole("button", { name: /^Move to Materials Issued/ }).first().click();
    const after = await column("Design Approved").getByRole("article").count();
    assert(after === before - 1, `Design Approved went ${before} -> ${after}`);

    await column("Ready for Trial").getByRole("button", { name: /WhatsApp status update/ }).first().click();
    const dialog = page.getByRole("dialog", { name: "WhatsApp status update" });
    await dialog.waitFor({ state: "visible" });
    const message = await dialog.getByRole("textbox").inputValue();
    assert(/BO-\d+/.test(message) && message.includes("Status: Ready for Trial"), `message: ${message.slice(0, 120)}`);
    const href = await dialog.getByRole("link", { name: "Open in WhatsApp" }).getAttribute("href");
    assert(href?.startsWith("https://wa.me/?text="), `href ${href} must not address a sample client`);
    await shot("flow-admin-orders-whatsapp");
    await page.keyboard.press("Escape");
  });

  await check("Bridal orders: create a new order", async () => {
    await page.getByRole("button", { name: "New order" }).click();
    const drawer = page.getByRole("dialog", { name: "New bridal order" });
    await drawer.locator("#o-client").fill("Test T.");
    await drawer.locator("#o-piece").fill("Verification bridal set");
    await drawer.getByRole("button", { name: "Create order" }).click();
    await page.getByText("Verification bridal set").first().waitFor();
  });

  /* --- Reset */
  await check("Reset demo data restores the sample set", async () => {
    await page.getByRole("button", { name: "Reset demo data" }).click();
    const dialog = page.getByRole("dialog", { name: "Reset demo data" });
    await dialog.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByText("Verification bridal set").waitFor({ state: "detached" });
    await page.goto(`${BASE}/admin#appointments`, { waitUntil: "networkidle" });
    assert((await page.getByRole("article", { name: new RegExp(bookingName) }).count()) === 0, "test booking survived the reset");
    await page.goto(`${BASE}/piece/${target.slug}`, { waitUntil: "networkidle" });
    assert((await page.getByText("Reserved for a viewing").count()) === 0, "storefront still shows the reservation");
  });

  await check("Flows ran with a clean console and no foreign requests", async () => {
    const hydration = sink.console.filter((l) => /hydrat|did not match/i.test(l));
    assert(hydration.length === 0, `hydration: ${hydration[0]}`);
    assert(sink.console.length === 0, sink.console.slice(0, 3).join(" | "));
    assert(sink.external.length === 0, sink.external.slice(0, 3).join(" | "));
    assert(sink.failed.length === 0, sink.failed.slice(0, 3).join(" | "));
  });

  await ctx.close();
}

/* ------------------------------------------------------------------ main */
(async () => {
  console.log(`Verifying ${BASE}\n`);
  const reachable = await fetch(BASE).then((r) => r.status).catch(() => 0);
  if (reachable !== 200) {
    const hint = reachable === 401 ? " That address is behind Vercel Authentication, so use the public production address." : REMOTE ? "" : " Start the app first.";
    console.error(`Cannot reach ${BASE} (status ${reachable}).${hint}`);
    process.exit(2);
  }

  await httpChecks();
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch(REMOTE && PROXY ? { proxy: { server: PROXY, bypass: "localhost,127.0.0.1" } } : {});
  try {
    await pageChecks(browser);
    await widthSweep(browser);
    if (!SKIP_FLOWS) await flows(browser);
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
  if (failed.length) {
    console.log("Failures:");
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
  }
  fs.writeFileSync(path.join(OUT, "verify-report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
  process.exit(failed.length ? 1 : 0);
})();
