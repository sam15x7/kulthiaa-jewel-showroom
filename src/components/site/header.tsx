"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useBooking } from "@/components/booking/booking-provider";
import { IconClose, IconGem, IconMenu } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Sheet } from "@/components/sheet";
import { ShortlistSheet } from "@/components/site/shortlist-sheet";
import { COLLECTIONS } from "@/lib/collections";
import { cn } from "@/lib/format";
import { useShortlist } from "@/lib/shortlist";
import { SITE } from "@/lib/site";

function useScrolled(threshold: number): boolean {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("scroll", notify, { passive: true });
      return () => window.removeEventListener("scroll", notify);
    },
    () => window.scrollY > threshold,
    () => false,
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const scrolled = useScrolled(24);
  const shortlist = useShortlist();
  const { openBooking } = useBooking();
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);

  // Only the home page lets the hero run behind a transparent header, and only from xl, where the
  // couture banner leaves the left half open. Below that the header sits on solid midnight above the photo.
  const solid = pathname !== "/" || scrolled;

  const navLink =
    "relative text-[0.9375rem] font-medium tracking-[0.01em] transition-colors after:absolute after:inset-x-0 after:-bottom-1.5 after:h-px after:origin-left after:scale-x-0 after:bg-champagne after:transition-transform after:duration-300 hover:after:scale-x-100 focus-visible:after:scale-x-100";

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 transition-[background-color,border-color,color] duration-300",
          solid ? "border-b border-linen bg-ivory/95 text-obsidian backdrop-blur" : "border-b border-transparent bg-midnight text-ivory xl:bg-transparent",
        )}
      >
        <div className="wrap grid h-[var(--header-h)] grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="-ml-2 flex size-11 items-center justify-center lg:hidden"
            >
              <IconMenu size={24} />
            </button>
            <nav aria-label="Primary" className="hidden items-center gap-9 lg:flex">
              <div className="group relative">
                <Link href="/#collections" className={navLink}>
                  Collections
                </Link>
                <div className="invisible absolute left-0 top-full pt-5 opacity-0 transition-opacity duration-200 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <ul className="min-w-64 border border-linen bg-ivory p-2 text-obsidian shadow-plate">
                    {COLLECTIONS.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/collections/${c.slug}`} className="block px-4 py-2.5 text-[0.9375rem] hover:bg-bone">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <Link href="/catalog" className={navLink}>
                Catalogue
              </Link>
              <Link href="/#showroom" className={navLink}>
                Showroom
              </Link>
            </nav>
          </div>

          <Link href="/" aria-label="Kulthiaa Jewel, home" className="flex items-center justify-center">
            <Logo tone={solid ? "dark" : "light"} preload className="max-h-12 w-auto sm:max-h-14" />
          </Link>

          <div className="flex items-center justify-end gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setShortlistOpen(true)}
              aria-label={`Open shortlist, ${shortlist.length} ${shortlist.length === 1 ? "piece" : "pieces"}`}
              className="relative flex h-11 items-center gap-2 px-2 text-[0.9375rem] font-medium"
            >
              <IconGem size={22} filled={shortlist.length > 0} className={shortlist.length ? "text-champagne" : ""} />
              <span className="hidden sm:inline">Shortlist</span>
              {shortlist.length ? (
                <span className="num flex size-5 items-center justify-center rounded-full bg-champagne text-[0.6875rem] font-bold text-obsidian">
                  {shortlist.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => openBooking()}
              className={cn("btn btn-sm hidden sm:inline-flex", solid ? "btn-ink" : "btn-line-light")}
            >
              Book a viewing
            </button>
          </div>
        </div>
      </header>

      <ShortlistSheet open={shortlistOpen} onClose={() => setShortlistOpen(false)} />

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Menu" tone="dark" panelClassName="max-w-none">
        <div className="flex h-full flex-col px-6 pb-8 pt-5">
          <div className="flex items-center justify-between">
            <Logo tone="light" className="max-h-11 w-auto" />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="-mr-2 flex size-11 items-center justify-center"
            >
              <IconClose size={24} />
            </button>
          </div>
          <nav aria-label="Mobile" className="mt-10 flex-1 overflow-y-auto">
            <ul className="space-y-1 font-serif text-[2.1rem] font-light leading-tight">
              <li>
                <Link href="/catalog" onClick={() => setMenuOpen(false)} className="block py-1.5">
                  Catalogue
                </Link>
              </li>
              {COLLECTIONS.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/collections/${c.slug}`}
                    onClick={() => setMenuOpen(false)}
                    className="block py-1.5 text-champagne-pale"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/#showroom" onClick={() => setMenuOpen(false)} className="block py-1.5">
                  Showroom
                </Link>
              </li>
            </ul>
          </nav>
          <div className="mt-6 grid gap-4 border-t border-ivory/15 pt-6">
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => {
                setMenuOpen(false);
                openBooking();
              }}
            >
              Book a private viewing
            </button>
            <p className="text-[0.875rem] text-ivory/70">
              {SITE.address.line1}, {SITE.address.line2}, {SITE.address.city} {SITE.address.pin}
            </p>
          </div>
        </div>
      </Sheet>
    </>
  );
}
