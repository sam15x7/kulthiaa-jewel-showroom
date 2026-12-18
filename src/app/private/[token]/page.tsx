import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { BookingProvider } from "@/components/booking/booking-provider";
import { BookButton } from "@/components/booking/book-button";
import { CatalogProvider } from "@/components/catalog/catalog-context";
import { IconWhatsApp } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { Wordmark } from "@/components/site/wordmark";
import { formatINR } from "@/lib/format";
import { SITE } from "@/lib/site";
import { waLink } from "@/lib/whatsapp";
import { lookbookTokenHash, unlockCookieName, unlockValid } from "@/server/lookbook-token";
import { getStore } from "@/server/store";
import { toPublic } from "@/server/catalog";
import { PinGate } from "./pin-gate";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const isExpired = (iso: string) => Date.parse(iso) < Date.now();

type RouteParams = { params: Promise<{ token: string }> };

export default function PrivateLookbookPage({ params }: RouteParams) {
  return (
    <Suspense fallback={<Shell><div className="h-40" aria-busy="true" /></Shell>}>
      <Lookbook params={params} />
    </Suspense>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 py-12 sm:px-10">
      <Wordmark className="mx-auto w-48 text-obsidian" />
      <div className="flex flex-1 flex-col justify-center py-16">{children}</div>
    </main>
  );
}

function Unavailable() {
  return (
    <Shell>
      <div className="mx-auto max-w-md text-center">
        <span className="mx-auto block h-px w-12 bg-champagne" aria-hidden="true" />
        <h1 className="display mt-8 text-[2.4rem] text-obsidian">This link is no longer available</h1>
        <p className="mt-4 leading-relaxed text-stone">
          Private lookbooks expire so that they stay private. Write to us and the concierge will prepare a fresh selection.
        </p>
        <a href={waLink("Namaste Kulthiaa Jewel, my private lookbook link has expired. Could you share a new one?")} target="_blank" rel="noopener noreferrer" className="btn btn-ink mt-8">
          <IconWhatsApp size={18} /> WhatsApp concierge
        </a>
      </div>
    </Shell>
  );
}

async function Lookbook({ params }: RouteParams) {
  const { token: raw } = await params;
  const token = decodeURIComponent(raw);
  const hash = lookbookTokenHash(token);
  const store = await getStore();
  const lb = hash ? await store.getLookbookByHash(hash) : null;
  if (!lb || lb.revokedAt || isExpired(lb.expiresAt)) return <Unavailable />;

  if (lb.pinHash) {
    const jar = await cookies();
    if (!unlockValid(lb.id, jar.get(unlockCookieName(lb.id))?.value)) {
      return (
        <Shell>
          <PinGate token={token} client={lb.clientName} />
        </Shell>
      );
    }
  }

  const all = await store.listProducts();
  const pieces = lb.skus
    .map((sku) => all.find((p) => p.sku === sku && !p.archived))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map(toPublic);

  void store.updateLookbook(lb.id, { views: lb.views + 1 }).catch(() => undefined);

  const expires = new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(lb.expiresAt));
  const ask = waLink(`Namaste Kulthiaa Jewel, I am viewing the private lookbook prepared for ${lb.clientName}.`);

  return (
    <CatalogProvider products={pieces}>
      <BookingProvider>
        <main className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-10">
          <header className="text-center">
            <Wordmark className="mx-auto w-48 text-obsidian" />
            <span className="mx-auto mt-14 block h-px w-12 bg-champagne" aria-hidden="true" />
            <p className="label mt-8 !text-[0.625rem] text-champagne-deep">A private lookbook</p>
            <h1 className="display mt-4 text-[clamp(2.4rem,5.6vw,4.4rem)] text-obsidian">Prepared for {lb.clientName}</h1>
            <p className="mx-auto mt-5 max-w-lg text-[1rem] leading-relaxed text-stone">
              {pieces.length} {pieces.length === 1 ? "piece" : "pieces"} chosen for you from the Pretoria Street vault. This page is private and
              closes on {expires}.
            </p>
          </header>

          <ul className="mt-20 grid gap-x-8 gap-y-16 sm:grid-cols-2">
            {pieces.map((p) => (
              <li key={p.sku}>
                <div className="relative aspect-[4/5] overflow-hidden bg-ivory ring-1 ring-inset ring-obsidian/10">
                  <ProductImage product={p} sizes="(min-width: 768px) 46vw, 94vw" quality={85} mat="p-10 md:p-14" lazy />
                </div>
                <div className="pt-6">
                  <p className="label !text-[0.625rem] text-stone">{p.sku}</p>
                  <h2 className="mt-2 font-serif text-[1.9rem] font-light leading-tight text-obsidian">{p.name}</h2>
                  <p className="mt-1 text-[0.9375rem] text-stone">
                    {[p.specs?.goldPurity, p.specs?.goldWeightG !== undefined ? `${p.specs.goldWeightG} g` : null, p.specs?.diamondCt !== undefined ? `${p.specs.diamondCt} ct` : null]
                      .filter(Boolean)
                      .join(", ") || p.category}
                  </p>
                  {lb.showPrices ? <p className="price mt-3 text-[1.5rem] text-obsidian">{formatINR(p.price)}</p> : <p className="label mt-3 !text-[0.625rem] text-stone">Price shared at viewing</p>}
                  <BookButton intent={{ skus: [p.sku] }} className="label link-edit mt-5 !text-[0.625rem] text-obsidian">
                    Request a viewing of this piece
                    <span className="arrow" aria-hidden="true">→</span>
                  </BookButton>
                </div>
              </li>
            ))}
          </ul>

          <footer className="mt-24 border-t border-obsidian/10 pt-12 text-center">
            <div className="mx-auto flex max-w-md flex-col gap-3">
              <BookButton intent={{ skus: pieces.map((p) => p.sku) }} className="btn btn-ink w-full">
                Request private viewing
              </BookButton>
              <a href={ask} target="_blank" rel="noopener noreferrer" className="btn btn-line w-full">
                <IconWhatsApp size={18} /> WhatsApp concierge
              </a>
            </div>
            <p className="mt-10 text-[0.875rem] text-stone">
              {SITE.address.line1}, {SITE.address.line2}, {SITE.address.city} {SITE.address.pin}
            </p>
          </footer>
        </main>
      </BookingProvider>
    </CatalogProvider>
  );
}
