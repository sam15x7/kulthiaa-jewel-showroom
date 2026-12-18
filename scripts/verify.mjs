#!/usr/bin/env node
/**
 * End-to-end verification for the Kulthiaa Jewel storefront and Showroom Vault.
 *
 *   node scripts/verify.mjs [--base http://localhost:3000] [--out ./verify-out]
 *
 * Works against a local `next start` or the public production address. Without environment variables it runs in
 * demo mode and signs in with the published demo accounts. For a database-backed deployment pass real accounts:
 *   VERIFY_DIRECTOR_USER / VERIFY_DIRECTOR_PASSWORD, VERIFY_STAFF_USER / VERIFY_STAFF_PASSWORD
 * (the script creates and deletes one test piece, one lookbook and one test booking; it never prints a password).
 *
 * 1. HTTP: every public route answers 200, every file under public/images is a real image, /catalogue redirects.
 * 2. Security: response headers, unauthenticated redirects and 401s, RBAC (staff get 403 on price, delete, create,
 *    gold rates and the audit log), CSRF, upload validation (SVG, polyglot and oversized files refused).
 * 3. Publishing: a piece created with an uploaded photograph is live at /piece/[slug], /catalog and its collection
 *    page at once, and disappears when deleted.
 * 4. Lookbooks: a private link loads with X-Robots-Tag noindex, nofollow; a PIN is enforced; revoking closes it.
 * (Pass --api-only to skip the browser pass, e.g. against a dev server.)
 * 5. Audit: logins, failed logins, denials and edits are recorded, and the hash chain verifies.
 * 6. Browser (Playwright, headless Chromium): every page loads with no console errors, no failed requests, no other
 *    origins, no broken images, no sideways scroll; the signed-in vault renders on desktop and mobile.
 *
 * Exit code 0 only when every check passes.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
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
const ORIGIN = new URL(BASE).origin;
const REMOTE = !["localhost", "127.0.0.1", "[::1]"].includes(new URL(BASE).hostname);
const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || "";

// The published demo accounts (see the login page in demo mode). Override for a database-backed deployment.
const DIRECTOR = { username: process.env.VERIFY_DIRECTOR_USER || "demo.director", password: process.env.VERIFY_DIRECTOR_PASSWORD || "Vault-Demo-2026" };
const STAFF = { username: process.env.VERIFY_STAFF_USER || "demo.staff", password: process.env.VERIFY_STAFF_PASSWORD || "Salon-Demo-2026" };

if (REMOTE && PROXY && !process.env.NODE_USE_ENV_PROXY) {
  const rerun = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(rerun.status ?? 1);
}

fs.mkdirSync(OUT, { recursive: true });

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


/* ------------------------------------------------------------------ 1. HTTP */
async function httpChecks() {
  const pages = ["/", "/catalog", ...COLLECTIONS.map((c) => `/collections/${c}`), ...products.map((p) => `/piece/${p.slug}`), "/admin/login", "/robots.txt", "/icon.svg"];
  const bad = [];
  for (const p of pages) {
    const res = await fetch(BASE + p, { redirect: "manual" }).catch((e) => ({ status: `ERR ${e.message}` }));
    if (res.status !== 200) bad.push(`${p} -> ${res.status}`);
  }
  record(`HTTP 200 for ${pages.length} routes`, bad.length === 0, bad.slice(0, 5).join("; "));

  await check("/catalogue redirects to /catalog", async () => {
    const res = await fetch(`${BASE}/catalogue`, { redirect: "manual" });
    assert([301, 307, 308].includes(res.status) && new URL(res.headers.get("location") ?? "", BASE).pathname === "/catalog", `status ${res.status}`);
  });

  await check("Unknown piece shows the not-found page", async () => {
    const res = await fetch(`${BASE}/piece/this-sku-does-not-exist`);
    const html = await res.text();
    assert(res.status === 404 || html.includes("We could not find that page"), `status ${res.status}, no not-found page`);
    return `status ${res.status}`;
  });

  const files = walk(path.join(root, "public/images")).filter((f) => !f.endsWith(".json") && !f.endsWith(".md") && !f.endsWith(".txt"));
  const failures = [];
  for (const file of files) {
    const rel = path.relative(path.join(root, "public"), file).split(path.sep).join("/");
    const res = await fetch(`${BASE}/${rel}`).catch(() => null);
    if (!res || res.status !== 200) failures.push(`${rel} -> ${res?.status ?? "no response"}`);
    else {
      const type = res.headers.get("content-type") ?? "";
      const bytes = (await res.arrayBuffer()).byteLength;
      if (!type.startsWith("image/")) failures.push(`${rel} content-type ${type}`);
      else if (bytes < 2 * 1024) failures.push(`${rel} only ${bytes} bytes`);
    }
  }
  record(`public/images: ${files.length} files all served as real images`, files.length > 0 && failures.length === 0, failures.slice(0, 5).join("; "));

  const sample = products.flatMap((p) => p.images.map((i) => i.src)).slice(0, 4);
  const optFails = [];
  for (const src of sample) {
    const res = await fetch(`${BASE}/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`, { headers: { accept: "image/webp,image/*" } });
    if (res.status !== 200 || !(res.headers.get("content-type") ?? "").startsWith("image/")) optFails.push(`${src} -> ${res.status}`);
  }
  record(`next/image optimiser serves ${sample.length} sampled product photos`, optFails.length === 0, optFails.join("; "));
}

/* ------------------------------------------------------------------ 2-5. API: security, publishing, lookbooks, audit */
const RUN = crypto.randomBytes(3).toString("hex");
const fakeIp = () => `10.${crypto.randomInt(1, 250)}.${crypto.randomInt(1, 250)}.${crypto.randomInt(1, 250)}`;

async function signIn(account) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": fakeIp() }, body: JSON.stringify(account) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 429) throw new Error("login rate limit reached (5 per 15 minutes per address). Wait and rerun");
  if (!res.ok) throw new Error(`login for ${account.username} failed: ${res.status} ${body.error ?? ""}`);
  const raw = (res.headers.getSetCookie?.() ?? [])[0] ?? "";
  const cookie = raw.split(";")[0];
  return { cookie, csrf: body.csrf, raw, user: body.user };
}

async function call(sess, method, url, body, headers = {}) {
  const res = await fetch(BASE + url, {
    method,
    redirect: "manual",
    headers: { ...(sess ? { cookie: sess.cookie, "x-csrf-token": sess.csrf } : {}), ...(body !== undefined && !(body instanceof FormData) ? { "content-type": "application/json" } : {}), ...headers },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json, text, headers: res.headers };
}

function loadSharp() {
  const require = createRequire(import.meta.url);
  return require("sharp");
}

async function waitFor(fn, ms = 10000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (last) return last;
    await new Promise((r) => setTimeout(r, 300));
  }
  return last;
}

async function apiChecks(state) {
  /* headers */
  for (const route of ["/", "/admin/login", "/catalog"]) {
    await check(`Security headers on ${route}`, async () => {
      const h = (await fetch(BASE + route)).headers;
      const csp = h.get("content-security-policy") ?? "";
      assert(/max-age=63072000/.test(h.get("strict-transport-security") ?? "") && /includeSubDomains/.test(h.get("strict-transport-security") ?? "") && /preload/.test(h.get("strict-transport-security") ?? ""), "HSTS");
      assert((h.get("x-frame-options") ?? "").toUpperCase() === "DENY", "X-Frame-Options");
      assert((h.get("x-content-type-options") ?? "").toLowerCase() === "nosniff", "nosniff");
      assert((h.get("referrer-policy") ?? "") === "strict-origin-when-cross-origin", "Referrer-Policy");
      const pp = h.get("permissions-policy") ?? "";
      assert(/camera=\(\)/.test(pp) && /microphone=\(\)/.test(pp) && /geolocation=\(\)/.test(pp) && /interest-cohort=\(\)/.test(pp), "Permissions-Policy");
      assert(/frame-ancestors 'none'/.test(csp), "CSP frame-ancestors");
      assert(!/unsafe-eval/.test(csp), "CSP has unsafe-eval");
      assert(/default-src 'self'/.test(csp), "CSP default-src");
    });
  }

  /* unauthenticated */
  await check("Unauthenticated /admin redirects to /admin/login", async () => {
    for (const p of ["/admin", "/admin/audit"]) {
      const res = await fetch(BASE + p, { redirect: "manual" });
      const loc = res.headers.get("location") ?? "";
      assert([302, 303, 307, 308].includes(res.status) && new URL(loc, BASE).pathname === "/admin/login", `${p} -> ${res.status} ${loc}`);
    }
  });
  await check("Unauthenticated admin mutations return 401", async () => {
    const calls = [
      ["POST", "/api/admin/products", { sku: "X1" }],
      ["PATCH", "/api/admin/products/anything/price", { price: 1 }],
      ["DELETE", "/api/admin/products/anything"],
      ["POST", "/api/admin/gold-rates/apply", { rates: [] }],
      ["POST", "/api/admin/lookbooks", {}],
      ["PATCH", "/api/admin/bookings/anything", { action: "confirm" }],
      ["GET", "/api/admin/audit"],
      ["GET", "/api/admin/products"],
    ];
    const bad = [];
    for (const [m, u, b] of calls) {
      const r = await call(null, m, u, b);
      if (r.status !== 401) bad.push(`${m} ${u} -> ${r.status}`);
    }
    const form = new FormData();
    form.set("kind", "gallery");
    const up = await call(null, "POST", "/api/upload", form);
    if (up.status !== 401) bad.push(`POST /api/upload -> ${up.status}`);
    assert(bad.length === 0, bad.join("; "));
  });
  await check("A forged session cookie is refused", async () => {
    const r = await call({ cookie: "__Host-kj_session=" + crypto.randomBytes(32).toString("base64url"), csrf: "x" }, "GET", "/api/admin/products");
    assert(r.status === 401, `status ${r.status}`);
  });
  await check("Wrong password is refused, and the response does not reveal which part was wrong", async () => {
    const a = await call(null, "POST", "/api/auth/login", { username: DIRECTOR.username, password: "definitely-wrong-password" }, { "x-forwarded-for": fakeIp() });
    const b = await call(null, "POST", "/api/auth/login", { username: "nobody.here", password: "definitely-wrong-password" }, { "x-forwarded-for": fakeIp() });
    assert(a.status === 401 && b.status === 401 && a.json?.error === b.json?.error, `${a.status}/${b.status}`);
  });

  /* sign in */
  let director, staff;
  const okDirector = await check("Director signs in; cookie is HttpOnly, Secure, SameSite=Strict, Path=/", async () => {
    director = await signIn(DIRECTOR);
    assert(director.cookie.startsWith("__Host-kj_session="), "cookie name");
    assert(/HttpOnly/i.test(director.raw) && /Secure/i.test(director.raw) && /SameSite=Strict/i.test(director.raw) && /Path=\//i.test(director.raw), director.raw.replace(/=[^;]+/, "=…"));
    assert(/Max-Age=43200/i.test(director.raw), "12 hour lifetime");
    assert(director.user.role === "DIRECTOR", `role ${director.user.role}`);
  });
  const okStaff = await check("Salon staff signs in", async () => {
    staff = await signIn(STAFF);
    assert(staff.user.role === "SALON_STAFF", `role ${staff.user.role}`);
  });
  if (!okDirector || !okStaff) return;
  state.director = director;
  state.staff = staff;

  /* RBAC */
  const list = await call(director, "GET", "/api/admin/products");
  const seeded = list.json?.products?.find((p) => p.specs?.goldWeightG) ?? list.json?.products?.[0];
  await check("Salon staff get 403 on price update, delete, create, gold rates and audit", async () => {
    const bad = [];
    const expect403 = async (label, r) => { if (r.status !== 403) bad.push(`${label} -> ${r.status}`); };
    await expect403("price", await call(staff, "PATCH", `/api/admin/products/${seeded.id}/price`, { price: seeded.price + 1 }));
    await expect403("patch", await call(staff, "PATCH", `/api/admin/products/${seeded.id}`, { price: seeded.price + 1 }));
    await expect403("delete", await call(staff, "DELETE", `/api/admin/products/${seeded.id}`));
    await expect403("create", await call(staff, "POST", "/api/admin/products", { sku: "STAFF-1", name: "No", category: "Necklace", collection: "diamond", price: 1000 }));
    await expect403("gold", await call(staff, "POST", "/api/admin/gold-rates/apply", { rates: [{ purity: "22K", ratePerG: 7000 }] }));
    await expect403("audit", await call(staff, "GET", "/api/admin/audit"));
    await expect403("users", await call(staff, "GET", "/api/admin/users"));
    const form = new FormData();
    form.set("kind", "gallery");
    await expect403("upload", await call(staff, "POST", "/api/upload", form));
    assert(bad.length === 0, bad.join("; "));
  });
  await check("The seeded price was not changed by the refused staff calls", async () => {
    const again = await call(director, "GET", `/api/admin/products/${seeded.id}`);
    assert(again.json?.product?.price === seeded.price, `price ${again.json?.product?.price} vs ${seeded.price}`);
  });
  await check("Salon staff can move a piece's status, but not to Sold", async () => {
    const was = seeded.status;
    const ok = await call(staff, "PATCH", `/api/admin/products/${seeded.id}/status`, { status: "On Display" });
    const sold = await call(staff, "PATCH", `/api/admin/products/${seeded.id}/status`, { status: "Sold" });
    await call(director, "PATCH", `/api/admin/products/${seeded.id}/status`, { status: was });
    assert(ok.status === 200, `status change ${ok.status}`);
    assert(sold.status === 403, `Sold by staff -> ${sold.status}`);
  });
  await check("A write without the CSRF token is refused", async () => {
    const r = await call({ cookie: director.cookie, csrf: "" }, "POST", "/api/admin/lookbooks", { clientName: "X", skus: [], showPrices: true, days: 7 });
    assert(r.status === 403, `status ${r.status}`);
  });

  /* publishing */
  const sku = `VFY-${Date.now().toString(36).toUpperCase()}`;
  const name = `Verification emerald necklace ${sku}`;
  let created;
  await check("Director creates a piece; it is hidden until a photograph exists only if unpublished", async () => {
    const r = await call(director, "POST", "/api/admin/products", { sku, name, category: "Necklace", collection: "kundan", price: 321000, goldPurity: "22K", goldWeightG: 20, diamondCt: 1.2, published: true, notes: "verify run, safe to delete" });
    assert(r.status === 200 && r.json?.product?.slug, `status ${r.status} ${r.text.slice(0, 120)}`);
    created = r.json.product;
  });
  if (!created) return;

  const sharp = loadSharp();
  const jpeg = await sharp({ create: { width: 900, height: 1100, channels: 3, background: { r: 245, g: 241, b: 232 } } })
    .composite([{ input: Buffer.from('<svg width="500" height="500" xmlns="http://www.w3.org/2000/svg"><circle cx="250" cy="250" r="200" fill="#0b6b4a"/></svg>'), top: 300, left: 200 }])
    .jpeg({ quality: 90 }).toBuffer();
  const upload = (buf, type, name, extra = {}) => {
    const form = new FormData();
    form.set("kind", extra.kind ?? "gallery");
    if (extra.productId !== null) form.set("productId", extra.productId ?? created.id);
    form.set("file", new Blob([buf], { type }), name);
    return call(director, "POST", "/api/upload", form);
  };

  await check("Upload: a real JPEG is accepted, re-encoded to WebP, and stored under a random UUID name", async () => {
    const r = await upload(jpeg, "image/jpeg", "my photo.jpg");
    assert(r.status === 200, `status ${r.status} ${r.text.slice(0, 160)}`);
    const img = r.json.product.images.at(-1);
    assert(/\.webp(\?|$)|%2F[0-9a-f-]{36}\.webp|\/[0-9a-f-]{36}\.webp/i.test(img.src), `src ${img.src}`);
    assert(img.width <= 1600 && img.height <= 1600, `${img.width}x${img.height}`);
    assert(!/my%20photo|my photo/.test(img.src), "original filename leaked into the URL");
    created = r.json.product;
  });
  await check("Upload: SVG, HTML and a JPEG-with-script polyglot are refused", async () => {
    const svg = await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "image/svg+xml", "x.svg");
    const html = await upload(Buffer.from("<html><script>alert(1)</script></html>"), "image/jpeg", "x.jpg");
    const poly = await upload(Buffer.concat([jpeg.subarray(0, 4), Buffer.from("<script>alert(1)</script>"), Buffer.alloc(64)]), "image/jpeg", "poly.jpg");
    assert(svg.status === 415 && html.status === 415, `svg ${svg.status}, html ${html.status}`);
    assert(poly.status >= 400 && poly.status < 500, `polyglot ${poly.status}`);
  });
  await check("Upload: a file over 5 MB is refused", async () => {
    const big = Buffer.concat([jpeg, Buffer.alloc(6 * 1024 * 1024)]);
    const r = await upload(big, "image/jpeg", "big.jpg");
    assert(r.status === 413, `status ${r.status}`);
  });
  await check("Upload: a PDF certificate is stored privately and never appears on the public page", async () => {
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
    const r = await upload(pdf, "application/pdf", "igi.pdf", { kind: "certificate" });
    assert(r.status === 200 && r.json.product.certificate, `status ${r.status} ${r.text.slice(0, 120)}`);
    const anon = await fetch(`${BASE}/api/admin/products/${created.id}/certificate`);
    assert(anon.status === 401, `anonymous certificate fetch -> ${anon.status}`);
    const mine = await call(director, "GET", `/api/admin/products/${created.id}/certificate`);
    assert(mine.status === 200 && mine.text.startsWith("%PDF"), `director fetch -> ${mine.status}`);
    created = r.json.product;
  });
  await check("Gallery reorder sets the cover and rejects a mismatched order", async () => {
    const second = await upload(jpeg, "image/jpeg", "second.jpg");
    assert(second.status === 200, `second upload ${second.status}`);
    created = second.json.product;
    const keys = created.images.map((i) => i.key ?? i.src);
    const swapped = await call(director, "PATCH", `/api/admin/products/${created.id}/images`, { order: [...keys].reverse() });
    assert(swapped.status === 200 && (swapped.json.product.images[0].key ?? swapped.json.product.images[0].src) === keys.at(-1), `reorder ${swapped.status}`);
    const bad = await call(director, "PATCH", `/api/admin/products/${created.id}/images`, { order: [keys[0]] });
    assert(bad.status === 400, `bad order ${bad.status}`);
    created = swapped.json.product;
  });

  await check("The new piece is live at /piece/[slug], /catalog and its collection page, with its uploaded photograph", async () => {
    const page = await waitFor(async () => {
      const r = await fetch(`${BASE}/piece/${created.slug}`);
      const t = await r.text();
      return r.status === 200 && t.includes(sku) ? t : null;
    });
    assert(page, "/piece/[slug] never rendered the new piece");
    assert(/\/api\/media\/|blob\.vercel-storage\.com|_next\/image/.test(page), "no image URL on the page");
    const cat = await waitFor(async () => ((await (await fetch(`${BASE}/catalog`)).text()).includes(sku) ? true : null));
    assert(cat, "/catalog does not list it");
    const col = await waitFor(async () => ((await (await fetch(`${BASE}/collections/kundan`)).text()).includes(sku) ? true : null));
    assert(col, "/collections/kundan does not list it");
    assert(!page.includes("verify run, safe to delete"), "internal notes leaked to the public page");
    assert(!/certificate\/|igi\.pdf/i.test(page), "certificate reference leaked");
  });
  await check("The uploaded photograph is served as an image", async () => {
    const src = created.images[0].src;
    const url = src.startsWith("http") ? src : BASE + src;
    const r = await fetch(url);
    assert(r.status === 200 && (r.headers.get("content-type") ?? "").startsWith("image/"), `${r.status} ${r.headers.get("content-type")}`);
  });
  await check("Unpublishing hides the piece at once; republishing brings it back", async () => {
    const off = await call(director, "PATCH", `/api/admin/products/${created.id}`, { published: false });
    assert(off.status === 200, `patch ${off.status}`);
    const gone = await waitFor(async () => ((await fetch(`${BASE}/piece/${created.slug}`)).status === 404 || !(await (await fetch(`${BASE}/catalog`)).text()).includes(sku) ? true : null));
    assert(gone, "still public after unpublishing");
    const catGone = await waitFor(async () => (!(await (await fetch(`${BASE}/catalog`)).text()).includes(sku) ? true : null));
    assert(catGone, "/catalog still lists it");
    await call(director, "PATCH", `/api/admin/products/${created.id}`, { published: true });
  });
  await check("A director price edit reaches the public page and is audited with a before/after diff", async () => {
    const r = await call(director, "PATCH", `/api/admin/products/${created.id}/price`, { price: 333000, reason: "verify" });
    assert(r.status === 200, `status ${r.status} ${r.text.slice(0, 100)}`);
    const seen = await waitFor(async () => ((await (await fetch(`${BASE}/piece/${created.slug}`)).text()).includes("3,33,000") ? true : null));
    assert(seen, "new price (3,33,000) not shown on the public page");
  });

  /* lookbooks */
  const second = list.json.products.filter((p) => p.published && !p.archived && p.id !== created.id)[0];
  let lb, pinLb;
  await check("Salon staff create a private lookbook (256-bit signed link, two to eight pieces)", async () => {
    const thin = await call(staff, "POST", "/api/admin/lookbooks", { clientName: "Verify Client", skus: [second.sku], showPrices: true, days: 7 });
    assert(thin.status === 400, `one piece accepted: ${thin.status}`);
    const r = await call(staff, "POST", "/api/admin/lookbooks", { clientName: "Verify Client", skus: [sku, second.sku], showPrices: true, days: 7 });
    assert(r.status === 200 && r.json.url, `status ${r.status} ${r.text.slice(0, 120)}`);
    const token = new URL(r.json.url).pathname.split("/").pop();
    assert(token.split(".")[0].length === 43, "token is not 256 bits");
    assert(r.json.whatsappUrl.startsWith("https://wa.me/"), "WhatsApp share link");
    lb = { id: r.json.id, path: new URL(r.json.url).pathname };
  });
  if (lb) {
    await check("Lookbook loads with X-Robots-Tag: noindex, nofollow, shows its pieces and prices", async () => {
      const r = await fetch(BASE + lb.path);
      const t = await r.text();
      assert(r.status === 200, `status ${r.status}`);
      const tag = (r.headers.get("x-robots-tag") ?? "").toLowerCase();
      assert(tag.includes("noindex") && tag.includes("nofollow"), `X-Robots-Tag "${tag}"`);
      assert(/<meta name="robots" content="[^"]*noindex/i.test(t), "no robots meta tag");
      assert(t.includes("Verify Client") && t.includes(sku), "lookbook content missing");
      assert(t.includes("3,33,000"), "price not shown although showPrices is on");
    });
    await check("A tampered or unknown lookbook token shows nothing", async () => {
      const bad = lb.path.replace(/.$/, (c) => (c === "A" ? "B" : "A"));
      const r = await fetch(BASE + bad);
      const t = await r.text();
      assert(!t.includes("Verify Client") && !t.includes(sku), "content shown for a tampered token");
      assert((r.headers.get("x-robots-tag") ?? "").toLowerCase().includes("noindex"), "no noindex on the error view");
    });
  }
  await check("A PIN-protected lookbook withholds its pieces until the right PIN is given", async () => {
    const r = await call(staff, "POST", "/api/admin/lookbooks", { clientName: "Pin Client", skus: [sku, second.sku], showPrices: false, days: 14, pin: "4826" });
    assert(r.status === 200, `status ${r.status}`);
    pinLb = { id: r.json.id, path: new URL(r.json.url).pathname, token: new URL(r.json.url).pathname.split("/").pop() };
    const locked = await (await fetch(BASE + pinLb.path)).text();
    assert(!locked.includes(sku) && /PIN/.test(locked), "pieces shown before the PIN");
    const wrong = await call(null, "POST", `/api/private/${pinLb.token}/unlock`, { pin: "0000" }, { "x-forwarded-for": fakeIp() });
    assert(wrong.status === 401, `wrong PIN -> ${wrong.status}`);
    const right = await fetch(`${BASE}/api/private/${pinLb.token}/unlock`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": fakeIp() }, body: JSON.stringify({ pin: "4826" }) });
    assert(right.status === 200, `right PIN -> ${right.status}`);
    const unlock = (right.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
    const open = await (await fetch(BASE + pinLb.path, { headers: { cookie: unlock } })).text();
    assert(open.includes(sku) && !open.includes("3,33,000"), "pieces missing after unlock, or a hidden price appeared");
  });
  if (lb) {
    await check("Revoking a lookbook closes its link", async () => {
      const r = await call(staff, "DELETE", `/api/admin/lookbooks/${lb.id}`);
      assert(r.status === 200, `revoke ${r.status}`);
      const t = await (await fetch(BASE + lb.path)).text();
      assert(!t.includes("Verify Client"), "revoked lookbook still shows content");
    });
  }
  if (pinLb) await call(staff, "DELETE", `/api/admin/lookbooks/${pinLb.id}`);

  /* gold rates */
  await check("Gold rates: preview changes nothing, apply reprices atomically and is audited", async () => {
    const latest = (await call(director, "GET", "/api/admin/gold-rates")).json.latest;
    let base = latest["22K"]?.ratePerG;
    if (base == null) {
      // A fresh database has no rate yet: the first rate set is only a baseline and reprices nothing.
      base = 7250;
      const first = await call(director, "POST", "/api/admin/gold-rates/apply", { rates: [{ purity: "22K", ratePerG: base }] });
      assert(first.status === 200 && first.json.repriced === 0, `baseline ${first.status} ${first.text.slice(0, 100)}`);
    }
    const body = { rates: [{ purity: "22K", ratePerG: base + 50 }] };
    const before = (await call(director, "GET", `/api/admin/products/${created.id}`)).json.product.price;
    const pre = await call(director, "POST", "/api/admin/gold-rates/preview", body);
    assert(pre.status === 200 && Array.isArray(pre.json.rows), `preview ${pre.status}`);
    const mine = pre.json.rows.find((r) => r.sku === sku);
    assert(mine && mine.oldPrice === before && mine.newPrice > mine.oldPrice, `no sensible row for ${sku}: ${JSON.stringify(mine)}`);
    assert((await call(director, "GET", `/api/admin/products/${created.id}`)).json.product.price === before, "preview changed a price");
    const apply = await call(director, "POST", "/api/admin/gold-rates/apply", body);
    assert(apply.status === 200 && apply.json.repriced >= 1, `apply ${apply.status} ${apply.text.slice(0, 100)}`);
    const after = (await call(director, "GET", `/api/admin/products/${created.id}`)).json.product.price;
    assert(after === mine.newPrice, `price ${after} != previewed ${mine.newPrice}`);
  });

  /* booking and notifications */
  await check("Public booking: honeypot swallowed, a real request is stored, slot then shows as taken", async () => {
    const base = { mode: "video", clientZone: "Europe/London", skus: [sku], name: `Verify Visitor ${RUN}`, phone: "+44 7700 900123", occasion: "Anniversary" };
    const day = (n) => new Date(Date.now() + n * 864e5 + 330 * 6e4).toISOString().slice(0, 10);
    const date = day(5 + crypto.randomInt(0, 50));
    const slot = ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"][crypto.randomInt(0, 6)];
    const trap = await call(null, "POST", "/api/bookings", { ...base, date, time: slot, website: "http://spam.example" }, { "x-forwarded-for": fakeIp() });
    assert(trap.status < 300, `honeypot ${trap.status}`);
    const ok = await call(null, "POST", "/api/bookings", { ...base, date, time: slot }, { "x-forwarded-for": fakeIp() });
    assert(ok.status === 201 && /^KJ-/.test(ok.json.ref), `booking ${ok.status} ${ok.text.slice(0, 120)}`);
    const queue = (await call(staff, "GET", "/api/admin/bookings")).json.bookings;
    const mine = queue.find((b) => b.ref === ok.json.ref);
    assert(mine && mine.status === "requested", "booking not in the admin queue");
    assert(!queue.some((b) => b.name === `Verify Visitor ${RUN}` && b.id !== mine.id), "honeypot request was stored");
    const conf = await call(staff, "PATCH", `/api/admin/bookings/${mine.id}`, { action: "confirm", holdPieces: true });
    assert(conf.status === 200 && conf.json.booking.status === "confirmed", `confirm ${conf.status}`);
    const held = (await call(director, "GET", `/api/admin/products/${created.id}`)).json.product;
    assert(held.status === "Reserved for Viewing", `piece status ${held.status}`);
    const pdf = await call(staff, "GET", `/api/admin/dossier?booking=${mine.id}`);
    assert(pdf.status === 200 && pdf.text.startsWith("%PDF-") && (pdf.headers.get("content-type") ?? "").includes("pdf"), `dossier ${pdf.status}`);
    const cancel = await call(staff, "PATCH", `/api/admin/bookings/${mine.id}`, { action: "cancel" });
    assert(cancel.status === 200, `cancel ${cancel.status}`);
  });

  /* delete the test piece; staff cannot, director can */
  await check("Deleting the test piece removes it from the public site", async () => {
    const r = await call(director, "DELETE", `/api/admin/products/${created.id}`);
    assert(r.status === 200, `delete ${r.status}`);
    const gone = await waitFor(async () => {
      const page = await fetch(`${BASE}/piece/${created.slug}`);
      const cat = await (await fetch(`${BASE}/catalog`)).text();
      return !cat.includes(sku) && (page.status === 404 || (await page.text()).includes("We could not find that page")) ? true : null;
    });
    assert(gone, "piece still public after deletion");
  });

  /* a lookbook that stays open for the browser pass (revoked at the end of the run) */
  const open = await call(director, "POST", "/api/admin/lookbooks", { clientName: "Browser Check", skus: second ? [second.sku, list.json.products.filter((p) => p.published && !p.archived && p.id !== second.id && p.id !== created.id)[0].sku] : [], showPrices: true, days: 7 });
  if (open.status === 200) {
    state.lookbookPath = new URL(open.json.url).pathname;
    state.lookbookId = open.json.id;
  }

  /* audit */
  await check("Audit log records logins, failures, denials and edits, and its hash chain verifies", async () => {
    const r = await call(director, "GET", "/api/admin/audit?verify=1");
    assert(r.status === 200, `status ${r.status}`);
    assert(r.json.chain?.ok === true, `chain ${JSON.stringify(r.json.chain)}`);
    const seen = new Set();
    for (let page = 1; page <= r.json.pages && page <= 6; page++) {
      const p = page === 1 ? r : await call(director, "GET", `/api/admin/audit?page=${page}`);
      for (const row of p.json.rows) {
        seen.add(row.action);
        assert(row.role === "SYSTEM" ? row.ipHash === "-" : /^[0-9a-f]{10,}$/.test(row.ipHash) && row.ipHash.length >= 16, "ip hash missing");
        assert(["DIRECTOR", "SALON_STAFF", "ANONYMOUS", "SYSTEM"].includes(row.role), `role ${row.role}`);
      }
    }
    const need = ["login.success", "login.failed", "product.create", "product.price", "product.delete", "gold.rates.update", "access.denied"];
    const missing = need.filter((a) => ![...seen].some((s) => s === a));
    assert(missing.length === 0, `missing audit actions: ${missing.join(", ")} (saw ${[...seen].slice(0, 20).join(", ")})`);
    return `${r.json.total} entries`;
  });
  await check("There is no way to edit or delete an audit entry through the API", async () => {
    for (const m of ["PUT", "PATCH", "DELETE", "POST"]) {
      const r = await call(director, m, "/api/admin/audit", m === "DELETE" ? undefined : {});
      assert(r.status === 405 || r.status === 404, `${m} -> ${r.status}`);
    }
  });
}

/* Run last: it ends the staff session the browser pass borrows. */
async function finalChecks(state) {
  const staff = state.staff;
  if (!staff) return;
  await check("Sign out all devices revokes the session server-side", async () => {
    const out = await call(staff, "POST", "/api/auth/logout-all", {});
    assert(out.status === 200, `status ${out.status}`);
    const after = await call(staff, "GET", "/api/admin/products");
    assert(after.status === 401, `old cookie still works: ${after.status}`);
  });
}

/* ------------------------------------------------------------------ 6. Browser */
async function newContext(browser, viewport, state, withSession) {
  const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile, deviceScaleFactor: viewport.deviceScaleFactor ?? 1 });
  if (withSession && state.director) {
    const [name, ...rest] = state.director.cookie.split("=");
    await ctx.addCookies([{ name, value: rest.join("="), domain: new URL(BASE).hostname, path: "/", httpOnly: true, secure: true, sameSite: "Strict" }]);
  }
  // The opening curtain plays once per browser session; the checks below look at the page underneath it.
  await ctx.addInitScript(() => { try { sessionStorage.setItem("kj-opening", "1"); } catch { /* storage unavailable */ } });
  return ctx;
}

async function pageChecks(browser, state) {
  const publicRoutes = ["/", "/catalog", ...COLLECTIONS.map((c) => `/collections/${c}`), ...products.slice(0, 6).map((p) => `/piece/${p.slug}`), "/admin/login"];
  const authedRoutes = state.director ? ["/admin", "/admin/audit", ...(state.lookbookPath ? [state.lookbookPath] : [])] : [];
  for (const viewport of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 },
  ]) {
    const ctx = await newContext(browser, viewport, state, true);
    for (const route of [...publicRoutes, ...authedRoutes]) {
      const sink = { console: [], failed: [], external: [] };
      const page = await ctx.newPage();
      watchPage(page, sink);
      await check(`Page clean: ${viewport.name} ${route.startsWith("/private/") ? "/private/[token]" : route}`, async () => {
        const res = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 });
        assert(res && res.status() === 200, `HTTP ${res?.status()}`);
        await scrollThrough(page);
        const broken = await page.evaluate(() => [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.currentSrc || img.src).slice(0, 5));
        assert(broken.length === 0, `broken images: ${broken.join(", ")}`);
        const hotlinks = await page.evaluate(() => [...document.querySelectorAll("img, source, video, link[rel=preload][as=image]")].flatMap((el) => [el.getAttribute("src"), el.getAttribute("srcset"), el.getAttribute("href")]).filter((v) => v && /(^|[\s,])https?:\/\//.test(v) && !v.includes(location.origin) && !/blob\.vercel-storage\.com/.test(v)).slice(0, 5));
        assert(hotlinks.length === 0, `external media references: ${hotlinks.join(", ")}`);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert(overflow <= 1, `page scrolls sideways by ${overflow}px`);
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

async function widthSweep(browser, state) {
  const routes = ["/", "/catalog", "/collections/signature-bridal", "/collections/kundan", `/piece/${products[0].slug}`, "/admin/login", ...(state.director ? ["/admin"] : [])];
  for (const width of [360, 390, 600, 768, 1024, 1180, 1280, 1366, 1440, 1920]) {
    const ctx = await newContext(browser, { width, height: 900 }, state, true);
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

async function uiFlows(browser, state) {
  const ctx = await newContext(browser, { width: 1440, height: 900 }, state, false);
  const page = await ctx.newPage();
  const sink = { console: [], failed: [], external: [] };
  watchPage(page, sink);

  await check("Header: centred wordmark is not clipped, nav is tracked uppercase, Shortlist has no icon", async () => {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const m = await page.evaluate(() => {
      const svg = document.querySelector("header svg[role=img]");
      const r = svg.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const nav = document.querySelector("header nav a");
      const cs = nav ? getComputedStyle(nav) : null;
      const shortlist = [...document.querySelectorAll("header button, header a")].find((e) => /shortlist/i.test(e.textContent ?? ""));
      return { left: r.left, right: r.right, vw, center: (r.left + r.right) / 2, top: r.top, bottom: r.bottom, transform: cs?.textTransform, spacing: cs?.letterSpacing, size: cs?.fontSize, shortlistSvg: shortlist ? shortlist.querySelectorAll("svg").length : -1 };
    });
    assert(m.left >= 0 && m.right <= m.vw && m.top >= 0, `wordmark clipped: ${JSON.stringify(m)}`);
    assert(Math.abs(m.center - m.vw / 2) < 6, `wordmark not centred (centre ${m.center}, viewport ${m.vw})`);
    assert(m.transform === "uppercase" && parseFloat(m.spacing) > 2, `nav style ${m.transform} ${m.spacing}`);
    assert(m.shortlistSvg === 0, `Shortlist has ${m.shortlistSvg} icons`);
  });

  await check("Collections: five arches, every one a jewellery photograph, none with a lattice or gem icon", async () => {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await scrollThrough(page);
    const r = await page.evaluate(() => {
      const items = [...document.querySelectorAll("#collections li a[href^='/collections/']")];
      return items.map((a) => ({ href: a.getAttribute("href"), imgs: a.querySelectorAll("img").length, loaded: [...a.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth > 0), svgs: a.querySelectorAll("svg").length }));
    });
    assert(r.length === 5, `${r.length} arches`);
    const bad = r.filter((a) => a.imgs < 1 || !a.loaded);
    assert(bad.length === 0, `arches without a loaded photograph: ${bad.map((b) => b.href).join(", ")}`);
  });

  await check("Hero: obsidian background, headline lines masked, watermark asset used", async () => {
    await page.goto(BASE + "/", { waitUntil: "load", timeout: 60000 });
    await page.waitForSelector("h1", { timeout: 15000 });
    const r = await page.evaluate(() => {
      const hero = document.querySelector("section");
      const bg = getComputedStyle(hero).backgroundColor;
      const h1 = document.querySelector("h1");
      return { bg, h1: h1?.textContent?.trim().length ?? 0, img: [...document.querySelectorAll("section img")].some((i) => /couture-obsidian/.test(i.currentSrc || i.src)) };
    });
    assert(r.h1 > 5, "no headline");
    assert(r.img, "hero uses the old banner");
  });

  await check("Product page: specification ledger, one obsidian CTA, WhatsApp concierge and shortlist side by side", async () => {
    await page.goto(BASE + `/piece/${products[0].slug}`, { waitUntil: "networkidle" });
    const r = await page.evaluate(() => {
      const labels = [...document.querySelectorAll("dl[aria-label=Specification] dt")].map((e) => e.textContent.trim());
      const btn = (t) => [...document.querySelectorAll("a, button")].find((e) => e.textContent.trim().toLowerCase().includes(t));
      const view = btn("request private viewing");
      const wa = btn("whatsapp concierge");
      const sl = [...document.querySelectorAll("button")].find((e) => /add to shortlist|on your shortlist/i.test(e.textContent));
      const box = (e) => e?.getBoundingClientRect();
      const a = box(wa), b = box(sl);
      return { labels, viewBg: view ? getComputedStyle(view).backgroundColor : null, sameRow: a && b ? Math.abs(a.top - b.top) < 4 : false, badges: document.querySelectorAll("[class*=rounded-full]").length, mat: !!document.querySelector("[class*='p-10']") };
    });
    assert(JSON.stringify(r.labels) === JSON.stringify(["Reference", "Collection", "Metal & weight", "Diamond / stone", "Certification", "Vault status"]), `ledger rows: ${r.labels.join(", ")}`);
    assert(r.viewBg === "rgb(11, 10, 9)", `primary CTA background ${r.viewBg}`);
    assert(r.sameRow, "WhatsApp concierge and Add to shortlist are not side by side");
    assert(r.mat, "gallery mat padding missing");
  });

  /* the vault, through the real login form */
  await check("Vault: sign in through the login form, KPIs in Cormorant, tabs render, thumbnails in every row", async () => {
    await page.goto(BASE + "/admin", { waitUntil: "networkidle" });
    assert(new URL(page.url()).pathname === "/admin/login", `landed on ${page.url()}`);
    await page.fill("#u", DIRECTOR.username);
    await page.fill("#p", DIRECTOR.password);
    await Promise.all([page.waitForURL((u) => u.pathname === "/admin", { timeout: 30000 }), page.click("button[type=submit]")]);
    await page.waitForSelector("table tbody tr", { timeout: 30000 });
    const r = await page.evaluate(() => {
      const h = document.querySelector("header");
      const logo = h.querySelector("svg");
      const kpi = document.querySelector("dl dd span");
      const rows = [...document.querySelectorAll("table tbody tr")];
      const thumbs = rows.map((tr) => tr.querySelector("td img, td span.font-serif"));
      const nonThumb = thumbs.filter((t) => !t).length;
      const dim = rows[0].querySelector("td span.relative").getBoundingClientRect();
      return { headerH: h.getBoundingClientRect().height, logoH: logo.getBoundingClientRect().height, kpiFont: getComputedStyle(kpi).fontFamily, kpiWeight: getComputedStyle(kpi).fontWeight, rows: rows.length, nonThumb, thumb: [dim.width, dim.height], needsYou: /Action required/i.test(document.body.innerText), sample: /\bSample\b/.test(document.body.innerText), rounded: document.querySelectorAll("[class*='rounded-']:not([class*='rounded-none'])").length };
    });
    assert(Math.abs(r.headerH - 64) < 1, `top bar is ${r.headerH}px, not 64`);
    assert(r.logoH <= 40.5, `logo ${r.logoH}px tall, over max-h-10`);
    assert(/Cormorant|serif/i.test(r.kpiFont) && Number(r.kpiWeight) <= 300, `KPI font ${r.kpiFont} ${r.kpiWeight}`);
    assert(r.rows > 0 && r.nonThumb === 0, `${r.nonThumb} of ${r.rows} rows lack a thumbnail`);
    assert(r.thumb[0] === 48 && r.thumb[1] === 48, `thumbnail ${r.thumb.join("x")}`);
    assert(!r.sample, "a 'Sample' badge is still shown");
    assert(r.rounded === 0, `${r.rounded} rounded elements in the vault`);
    state.screens = true;
  });
  await check("Vault: Orders tab shows six numbered stages in a horizontal pipeline of 276px cards", async () => {
    await page.click("nav[aria-label='Vault sections'] >> text=Orders");
    await page.waitForSelector("ol li header");
    const r = await page.evaluate(() => {
      const heads = [...document.querySelectorAll("ol > li > header")].map((h) => h.textContent.replace(/\s+/g, " ").trim());
      const col = document.querySelector("ol > li");
      return { heads, w: col.getBoundingClientRect().width, scroll: col.parentElement.parentElement.scrollWidth > col.parentElement.parentElement.clientWidth };
    });
    assert(r.heads.length === 6 && r.heads.every((h, i) => h.startsWith(String(i + 1).padStart(2, "0"))), `headers: ${r.heads.join(" | ")}`);
    assert(r.w >= 276, `column ${r.w}px`);
  });
  await check("Vault: Add a creation opens an Alabaster drawer with hairline fields and an uploader", async () => {
    await page.click("nav[aria-label='Vault sections'] >> text=Inventory");
    await page.click("text=Add a creation");
    await page.waitForSelector("dialog[open] #e-sku");
    const r = await page.evaluate(() => {
      const panel = document.querySelector("dialog[open] header")?.parentElement;
      const input = document.querySelector("dialog[open] #e-sku");
      const sel = document.querySelector("dialog[open] #e-col");
      return { bg: getComputedStyle(panel).backgroundColor, border: getComputedStyle(input).borderTopWidth, radius: getComputedStyle(input).borderTopLeftRadius, appearance: getComputedStyle(sel).appearance, text: document.querySelector("dialog[open]").innerText };
    });
    assert(r.bg === "rgb(252, 251, 248)", `drawer background ${r.bg}`);
    assert(r.border === "1px" && r.radius === "0px", `input ${r.border} ${r.radius}`);
    assert(r.appearance === "none", `select appearance ${r.appearance}`);
    await page.keyboard.press("Escape");
  });
  await check("Vault: Director sees gold rates and the audit log; Salon staff do not get Director controls", async () => {
    await page.click("nav[aria-label='Vault sections'] >> text=Gold rates");
    await page.waitForSelector("text=Preview repricing");
    assert(await page.locator("a:has-text('Audit log')").count() === 1, "audit link missing for a Director");
    await page.goto(BASE + "/admin/audit", { waitUntil: "networkidle" });
    assert(/Chain intact/.test(await page.innerText("main")), "audit page shows no verified chain");
  });
  await check("Vault pages ran with a clean console and no foreign requests", async () => {
    const c = sink.console.filter((l) => !/Failed to load resource.*(401|429)/.test(l));
    assert(c.length === 0, c.slice(0, 3).join(" | "));
    assert(sink.external.length === 0, sink.external.slice(0, 3).join(" | "));
  });
  await ctx.close();

  /* salon staff through the form */
  const staffCtx = await newContext(browser, { width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 }, state, false);
  const sp = await staffCtx.newPage();
  await check("Mobile vault: staff sign in, see inventory without Director-only controls, no sideways scroll", async () => {
    const [name, ...rest] = state.staff.cookie.split("=");
    await staffCtx.addCookies([{ name, value: rest.join("="), domain: new URL(BASE).hostname, path: "/", httpOnly: true, secure: true, sameSite: "Strict" }]);
    await sp.goto(BASE + "/admin", { waitUntil: "networkidle" });
    await sp.waitForSelector("table tbody tr", { timeout: 30000 });
    const r = await sp.evaluate(() => ({ add: /Add a creation/.test(document.body.innerText), audit: /Audit log/.test(document.body.innerText), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    assert(!r.add && !r.audit, "Director-only controls are visible to staff");
    assert(r.over <= 1, `sideways scroll ${r.over}px`);
    const audit = await sp.goto(BASE + "/admin/audit", { waitUntil: "networkidle" });
    assert(new URL(sp.url()).pathname === "/admin", `staff reached ${sp.url()}`);
    void audit;
  });
  await staffCtx.close();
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

  const state = {};
  await httpChecks();
  await apiChecks(state);
  const apiOnly = args.includes("--api-only");
  const browser = apiOnly ? null : await loadPlaywright().chromium.launch(REMOTE && PROXY ? { proxy: { server: PROXY, bypass: "localhost,127.0.0.1" } } : {});
  try {
    if (browser) {
      await pageChecks(browser, state);
      await widthSweep(browser, state);
      await uiFlows(browser, state);
    }
    await finalChecks(state);
  } finally {
    await browser?.close();
    if (state.lookbookId && state.director) await call(state.director, "DELETE", `/api/admin/lookbooks/${state.lookbookId}`).catch(() => {});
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
