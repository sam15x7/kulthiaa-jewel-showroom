# Kulthiaa Jewel: private-viewing storefront and showroom portal (design concept)

A pitch-ready concept for **Kulthiaa Jewel Pvt Ltd**, Ground Floor, 3 Pretoria Street, Elgin, Kolkata 700071.
An editorial storefront built around private viewings (in the showroom or on a WhatsApp video call), and a
demo showroom portal at `/admin` for stock, bridal orders at the karigar, and the appointment queue.

> **This is a concept prepared for the business, not the official website.** It uses the business's real name,
> logo, catalogue and photographs, so every page carries a disclosure bar, the footer repeats it, and the site
> asks search engines not to index it (`robots` noindex, `Disallow: /`).

Live preview: https://kulthiaa-jewel-showroom.vercel.app

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · fonts self-hosted
(Cormorant Garamond, Plus Jakarta Sans). No database, no API keys, no environment variables.

## Run it

Node 20 or later (built on 22).

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Deploy

Vercel, framework preset Next.js, Node 22, no environment variables. The project is connected to this repository's
`main` branch; the public address is https://kulthiaa-jewel-showroom.vercel.app. Vercel's default deployment
protection can put per-deployment and preview addresses behind a team login, so share the address above.

## What is in it

| Route | What it is |
| --- | --- |
| `/` | Couture hero, heritage, the five collections, selected pieces, a bridal band, the Pretoria Street showroom with its entrance photograph, hours and a click-to-load map |
| `/catalog` | All 18 listed pieces, filterable by collection, category (Necklace, Bracelet, Rings, Bridal) and price band |
| `/collections/[slug]` | Diamond, Ishwaraa Gold Collection, Taraash Polki, Kundan, Signature Bridal. Collections with no listed pieces say so and offer a viewing or a WhatsApp enquiry |
| `/piece/[slug]` | Photograph, SKU, price in Indian grouping (₹12,59,440), gold weight and diamond carats, price breakup, BIS and IGI badges, **Book private viewing** (pre-fills the SKU) and **Inquire on WhatsApp** (`wa.me/919830117725`, SKU and price in the message) |
| booking drawer | In the showroom or WhatsApp video call (NRI-friendly local-time equivalents), day and slot, shortlisted SKUs attached, name, phone and occasion. Saved to `localStorage` and visible in the portal at once |
| `/admin` | Reached from the footer link "Showroom Portal (Demo)". Inventory with status (In Vault, On Display, Reserved for Viewing, Sold), gold weight, diamond carat and IGI number; a bridal and karigar order board (Design Approved to Delivered) with a one-click WhatsApp status preview; and the appointments queue with confirm and reschedule |

## Real data and sample data

| Real, imported from the business's public presence | Sample, for the demo |
| --- | --- |
| Logo, 18 products (SKU, price, gold weight, diamond carat, gross weight, price breakup, photograph) and the three banners from kulthiaajewel.com | IGI certificate numbers (`IGI-SAMPLE-xxxxxx`) and the starting stock status of each piece |
| About-page words used in the heritage section (edited only for grammar) | Bridal and karigar orders, clients, phone numbers (masked) and appointments in the portal |
| The showroom entrance photograph, address, phone and opening time from the public Google Maps listing | BIS and IGI badges are placeholders until real hallmark and certificate details are supplied |

Everything marked sample says so in the interface. Portal changes live in the visitor's own browser
(`localStorage`); **Reset demo data** in the portal restores the sample set.

## Scripts

```bash
node scripts/scrape-site.mjs     # re-import the catalogue, logo and banners from kulthiaajewel.com (1 request/second, cached)
node scripts/scrape-maps.mjs     # read the Google Maps listing: showroom photo(s) and facts. Plain headless Chromium, no evasion
node scripts/audit-images.mjs    # every image valid, over 5 KB, local, referenced; no duplicates, hotlinks or template junk (--fix, --prune)
node scripts/verify.mjs --base http://localhost:3000   # Playwright end-to-end pass, see below
node scripts/verify.mjs --base https://kulthiaa-jewel-showroom.vercel.app   # the same pass against the live site
```

The importer deliberately leaves out the official site's template leftovers ("Office Dress", "Sample product",
"$80.00", "SKU: 12345", "Metal Resin", broken `<video>` tags, offer banners). `verify.mjs` checks:
every route and every file in `public/images` answers 200 with real image bytes; each page on desktop and phone has
zero console messages, hydration warnings, failed requests, requests to other origins, broken images or sideways
scroll; no sideways scroll at ten widths from 360 to 1920 px; and the flows end to end (WhatsApp link carries SKU and
price, booking appears in the portal, confirming holds the piece, inventory and price edits persist, the karigar board
moves cards, reset restores the sample set).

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
- Pieces added in the portal have no public page. An unknown piece URL shows the not-found page, marked noindex
  (HTTP 404 on Vercel, 200 under `next start`, which is how Next.js streams with Cache Components).

## Structure

```
src/app/(site)/        storefront routes      src/app/admin/   portal route
src/components/        home, catalog, product, booking, admin, shared UI
src/lib/               types, INR and time helpers, stores (inventory, bookings, orders, shortlist), WhatsApp text
src/data/              products, brand, hero, showroom, place, about, source-manifest (all generated by the scripts)
public/images/         brand, hero, products, showroom (all local, nothing is hotlinked)
scripts/               scrapers, image audit, verification
```

Design tokens (ivory `#FAF7F2`, obsidian `#121212`, champagne `#C5A467`, midnight `#09182F` from the house's couture
banner) live in `src/app/globals.css`.
