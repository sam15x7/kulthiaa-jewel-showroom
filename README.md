# Kulthiaa Jewel: private-viewing storefront and Showroom Vault CMS (design concept)

A pitch-ready concept for **Kulthiaa Jewel Pvt Ltd**, Ground Floor, 3 Pretoria Street, Elgin, Kolkata 700071.
An editorial storefront built around private viewings (in the showroom or on a WhatsApp video call), and a
Showroom Vault at `/admin` (server-side sessions, role-based access, an immutable audit log) for stock, uploads,
private lookbooks, gold-rate repricing, bridal orders at the karigar, and the appointment queue.

> **This is a concept prepared for the business, not the official website.** It uses the business's real name,
> logo, catalogue and photographs, so every page carries a disclosure bar, the footer repeats it, and the site
> asks search engines not to index it (`robots` noindex, `Disallow: /`).
> The repository is public, so it contains no credentials: only the labelled demo accounts below.

Live preview: https://kulthiaa-jewel-showroom.vercel.app

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · fonts self-hosted
(Cormorant Garamond, Plus Jakarta Sans), Framer Motion and Lenis for motion, Drizzle ORM and PostgreSQL in production mode. The preview needs no environment variables.

## Two modes

| | Demo mode (default) | Production mode |
| --- | --- | --- |
| Switch | `DATABASE_URL` unset, or `DEMO_MODE=true` | `DATABASE_URL` set |
| Data | Sample catalogue, bookings and orders held in **server memory**. It resets on every restart or redeploy, and different serverless instances can disagree | PostgreSQL through Drizzle ORM, parameterised queries only |
| Photographs and certificates | Held in memory, served from `/api/media/*` | Vercel Blob. Photographs are public blobs under random UUID names. Certificates are AES-256-GCM ciphertext in private blobs |
| Sign-in | Two clearly labelled demo accounts, shown on the login page | Real accounts, Argon2id, optional TOTP |
| Email | Logged and skipped | Resend, to the concierge address |

The live preview runs in demo mode with no environment variables. Its demo accounts are published on purpose, are not
real credentials, and are shown only while demo mode is on.

| Account | Username | Password | Can do |
| --- | --- | --- | --- |
| Director | `demo.director` | `Vault-Demo-2026` | Everything, including prices, gold rates, deleting a piece, uploads, staff accounts, the audit log |
| Salon staff | `demo.staff` | `Salon-Demo-2026` | Appointments, karigar orders, vault status, lookbooks. Refused (403) on prices, gold rates, deletes, uploads and the audit log |

To use your own Director login in demo mode, set `DEMO_DIRECTOR_USER` and `DEMO_DIRECTOR_PASSWORD`. Choose a password
of at least 12 characters; short passwords are refused in production mode.

## Run it

Node 20 or later (built on 22).

```bash
npm install
npm run dev        # http://localhost:3000, demo mode
npm run build && npm start
```

### Production mode

1. Provision PostgreSQL (Neon, Supabase, Vercel Postgres, RDS) and a Vercel Blob store. Optionally an Upstash Redis and a Resend domain.
2. Set the variables in [`.env.example`](.env.example). At minimum `DATABASE_URL`, `VAULT_ENCRYPTION_KEY`, `BLOB_READ_WRITE_TOKEN`, and `ADMIN_BOOTSTRAP_USER` / `ADMIN_BOOTSTRAP_PASSWORD` for the first Director.
3. `npm run build` applies the SQL migrations in `drizzle/` first (`scripts/db-migrate.mjs`, a no-op without `DATABASE_URL`), then builds. Run `npm run db:migrate` by hand to migrate only. After editing `src/server/db/schema.ts`, run `npm run db:generate` and **re-append the audit-log trigger block** from the previous migration, because the generator does not know about it.
4. Sign in at `/admin/login`, turn on two-factor under Security, create staff accounts, then remove the bootstrap variables.

## Deploy

Vercel, framework preset Next.js, Node 22. The project is connected to this repository's `main` branch and every push
deploys. The public address is https://kulthiaa-jewel-showroom.vercel.app. Vercel's default deployment protection can
put per-deployment and preview addresses behind a team login, so share the address above.

## Showroom Vault (`/admin`)

- **Creations.** Add, edit, archive and delete pieces: SKU, title, collection, category, price, gold purity and weight,
  diamond or stone carat, gross weight, optional price breakup (checked to add up), IGI report and BIS HUID, vault status,
  published or hidden, internal notes. A new piece is live at `/piece/[slug]`, `/catalog` and its collection page at once
  (tag and path revalidation with immediate expiry).
- **Photographs.** Drag-and-drop up to six per piece, reorder (the first is the cover), delete. Each is identified by its
  magic bytes (JPEG, PNG, WebP only), capped at 5 MB, re-encoded to WebP at no more than 1600 px with metadata stripped, and
  stored under a random UUID name. SVG, HTML and polyglot files are refused.
- **Certificate.** One private IGI or BIS scan (PDF or JPG) per piece, encrypted at rest and streamed only to signed-in staff.
- **Collections.** Custom arch cover and page banner per collection, so the empty collections can be dressed without code.
- **Private lookbooks.** Two to eight pieces for one client, prices shown or hidden, 7 or 14 days, optional four-digit PIN.
  The link carries 256 bits of randomness plus a signature, is shown once, is `noindex, nofollow`, and can be shared to WhatsApp
  in one click or revoked.
- **Gold rates.** Daily 22K, 18K and 14K rate per gram, a preview table of old against new prices, then one atomic
  transaction. The first rate recorded for a purity is a baseline and reprices nothing.
- **Dossier PDF.** A proforma estimate and viewing dossier on the house letterhead: photograph, weights, IGI reference,
  HSN 7113 and the 3% GST breakup. The standard PDF fonts have no rupee glyph, so amounts are printed as `INR`.
- **Appointments and orders.** Confirm (optionally holding the pieces), reschedule, complete, cancel, and a prepared
  WhatsApp confirmation. A six-stage karigar pipeline with a prepared client update at each stage.
- **Audit log** (`/admin/audit`, Directors). Append-only and hash-chained; see below.

## Security model

- **Passwords:** Argon2id (`@node-rs/argon2`, 64 MiB, 3 passes, parallelism 1). A dummy hash is verified for unknown users so response time does not reveal them.
- **Sessions:** a 256-bit random token in an `HttpOnly; Secure; SameSite=Strict; Path=/` `__Host-` cookie; only its SHA-256 is stored.
  12-hour sliding expiry. "Sign out all devices" revokes every session server-side.
- **CSRF:** SameSite=Strict, an Origin check, and a per-session token (`x-csrf-token`) compared in constant time.
- **Roles:** `DIRECTOR` and `SALON_STAFF`. `src/proxy.ts` turns away requests with no session cookie, and every handler calls
  `requireSession(role)` again, so the proxy is never the only gate. Refusals are written to the audit log.
- **Two-factor:** optional TOTP (RFC 6238) for any Director; the secret is encrypted with AES-256-GCM (random 96-bit IV, key derived from `VAULT_ENCRYPTION_KEY`).
- **Rate limits:** login 5 per 15 minutes per address plus a 15-minute account lockout after five failures; bookings 5 per hour with a honeypot;
  uploads and lookbook PIN tries are limited too. Shared across instances when Upstash is configured, otherwise per instance.
- **Audit log:** each entry has a timestamp, role, hashed IP and a before/after JSON diff, and is chained to the previous entry by SHA-256.
  In PostgreSQL, triggers reject `UPDATE`, `DELETE` and `TRUNCATE`. There is no API route that writes to it other than the server's own logging.
- **Validation:** Zod on every body, strict (unknown keys refused). Drizzle parameterised queries. Constant-time comparison for PINs, CSRF and token hashes.
- **Headers** (`next.config.ts`): HSTS (2 years, includeSubDomains, preload), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  a locked-down `Permissions-Policy`, and a CSP with `frame-ancestors 'none'` and no `unsafe-eval`.
  **Trade-off:** the CSP allows `'unsafe-inline'` for scripts and styles. A per-request nonce would make every page dynamic and defeat the static, cached storefront, so this is a
  deliberate choice. Everything else in the policy is restricted to the site's own origin, its Blob host and the click-to-load Google map.
- **Secrets:** all server-side, none prefixed `NEXT_PUBLIC_`.

### Honest limits

- Verified here against local PostgreSQL 16 and demo mode. **Vercel Blob, Upstash Redis and Resend were not exercised against the real services** (no credentials in the build environment); their code paths are written to their documented REST and SDK contracts and fall back safely when unconfigured.
- Demo data lives in memory and resets; do not enter real client details in the preview.
- A demo deployment can run as several serverless instances that do not share memory. Demo logins are signed tokens, so
  signing in works on any instance, but edits, uploads, bookings and lookbooks made in the vault live in the instance that
  handled them and can be missing on the next request. Sign-out is recorded per instance. This is exactly what the database
  mode removes, and it is why `verify.mjs` is only fully deterministic against a local server or a database-backed deployment.
- A "locked 120 fps" cannot be proven in a headless browser. Motion is limited to `transform`, `opacity` and `clip-path`, idle work is zero, and low-end devices and reduced-motion users get a lighter tier.

## What is in it

| Route | What it is |
| --- | --- |
| `/` | Opening curtain (once per session), obsidian couture hero, heritage, the five collection arches, selected pieces, a bridal band, the Pretoria Street showroom, hours and a click-to-load map |
| `/catalog` | Every published piece, filterable by collection, category and price band. `/catalogue` redirects here |
| `/collections/[slug]` | Diamond, Ishwaraa Gold Collection, Taraash Polki, Kundan, Signature Bridal, with an optional banner. Collections with no listed pieces say so and offer a viewing or a WhatsApp enquiry |
| `/piece/[slug]` | Matted photograph, a six-row specification ledger (reference, collection, metal and weight, stone carat, certification, vault status), price breakup, **Request private viewing**, **WhatsApp concierge** and **Add to shortlist** |
| `/private/[token]` | A client's private lookbook: `noindex, nofollow`, optional PIN, optional prices, direct viewing request |
| `/admin/login`, `/admin`, `/admin/audit` | The Showroom Vault, described above |
| booking drawer | In the showroom or on a WhatsApp video call (NRI-friendly local-time equivalents), day and slot, shortlisted SKUs attached, name, phone and occasion. Posted to `/api/bookings`, emailed to the concierge, queued in the vault |

## Real data and sample data

| Real, imported from the business's public presence | Sample, for the demo |
| --- | --- |
| Logo, 18 products (SKU, price, gold weight, diamond carat, gross weight, price breakup, photograph) and the three banners from kulthiaajewel.com | IGI certificate numbers (`IGI-SAMPLE-xxxxxx`) and the starting stock status of each piece |
| About-page words used in the heritage section (edited only for grammar) | Bridal and karigar orders, clients, phone numbers (masked) and appointments in the portal |
| The showroom entrance photograph, address, phone and opening time from the public Google Maps listing | The public page shows an IGI number or BIS HUID only after a Director enters a real one; sample numbers are never shown |

Sample records are seeded only in demo mode. In production mode the catalogue starts from the real imported pieces and
everything else starts empty. Shortlists live in the visitor's own browser (`localStorage`); nothing else does.

## Scripts

```bash
node scripts/scrape-site.mjs     # re-import the catalogue, logo and banners from kulthiaajewel.com (1 request/second, cached)
node scripts/scrape-maps.mjs     # read the Google Maps listing: showroom photo(s) and facts. Plain headless Chromium, no evasion
node scripts/audit-images.mjs    # every image valid, over 5 KB, local, referenced; no duplicates, hotlinks or template junk (--fix, --prune)
node scripts/verify.mjs --base http://localhost:3000   # Playwright end-to-end pass, see below
node scripts/verify.mjs --base https://kulthiaa-jewel-showroom.vercel.app   # the same pass against the live site
```

The importer deliberately leaves out the official site's template leftovers ("Office Dress", "Sample product",
"$80.00", "SKU: 12345", "Metal Resin", broken `<video>` tags, offer banners). `verify.mjs` signs in with the published
demo accounts (or `VERIFY_DIRECTOR_USER` / `VERIFY_DIRECTOR_PASSWORD` and the `VERIFY_STAFF_*` pair for a database-backed
deployment) and checks: every route and public image; security headers; `/admin` redirects and unauthenticated mutations
return 401; Salon staff get 403 on price, delete, create, gold rates and audit; CSRF; upload validation (SVG, polyglot and
oversized files refused); a new piece with an uploaded photograph is live at `/piece/[slug]`, `/catalog` and its collection
page at once, and gone when deleted; a lookbook link loads with `X-Robots-Tag: noindex, nofollow`, enforces its PIN and can
be revoked; the gold-rate preview and apply; a public booking with honeypot; the audit chain; and, in headless Chromium on
desktop and phone, zero console messages, failed requests, other origins, broken images or sideways scroll on every page,
the vault included. The script creates and removes its own test piece and lookbook. Login limits are per address, so on a
shared address wait fifteen minutes between runs.

## Things to confirm with the showroom before any public use

- **Photograph size.** The official site's product photos are only 500 px square (bracelet 450 px), so pieces are
  shown at no more than about 560 px. Ask for the originals.
- **Bracelet reference.** The bracelet has no SKU on the official site; `B-0002` is a reference made up here (the
  page says "Reference", not "SKU").
- **Collections.** On the official site every necklace is listed under both Diamond and Signature, and the Ishwaraa
  Gold, Taraash (Polki) and Kundan categories are empty. Those three are shown as "by appointment" rather than with
  invented stock.
- **Opening hours.** Google Maps publishes only "Thursday 11 AM to 8 PM". Monday to Saturday, Sunday closed and the
  video-call hours are assumptions (`src/lib/site.ts`).
- **Showroom photograph.** The Maps listing has one public photograph, and its rights stay with whoever uploaded it.
  Replace it with the showroom's own photography. The Maps listing also gives the website as kulthia.com; the brief
  and this build use kulthiaajewel.com.
- **Wording.** The heritage copy is the house's own About text with grammar fixes ("woman who are" to "women who
  are"). Confirm the wording is theirs to keep.
- **Price breakups.** Shown only where the official figures add up to the listed price (two pieces do not).
- An unknown piece URL returns a real 404 with the not-found page.

## Structure

```
src/app/(site)/        storefront routes      src/app/admin/   vault routes     src/app/private/  lookbooks
src/components/        home, catalog, product, booking, admin, shared UI
src/lib/               types, INR and time helpers, booking rules, shortlist, WhatsApp text
src/server/            env, crypto, auth, API wrapper, stores (memory and PostgreSQL), uploads, pricing, dossier PDF
src/app/api/           route handlers (auth, admin, upload, bookings, private)
drizzle/               SQL migrations (including the audit-log immutability triggers)
src/data/              products, brand, hero, showroom, place, about, source-manifest (all generated by the scripts)
public/images/         brand, hero, products, showroom (all local, nothing is hotlinked)
scripts/               scrapers, image audit, verification
```

Design tokens (Obsidian `#0B0A09`, Ivory `#F7F4EE`, Alabaster `#FCFBF8`, Champagne `#B5945B` and `#D4B982`) live in `src/app/globals.css`.
