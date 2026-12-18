"use client";

import Link from "next/link";
import { useState } from "react";
import { useBooking } from "@/components/booking/booking-provider";
import { IconClose, IconMenu } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { ShortlistSheet } from "@/components/site/shortlist-sheet";
import { Wordmark } from "@/components/site/wordmark";
import { COLLECTIONS } from "@/lib/collections";
import { useShortlist } from "@/lib/shortlist";
import { SITE } from "@/lib/site";

/**
 * One header for the whole site: obsidian, with the wordmark on the centre line. It is the same colour as the
 * home hero, so over the hero it simply continues the page, and over every light page it frames it. Because it
 * never changes colour while scrolling there is nothing to transition: no blur, no background fade.
 */
export function SiteHeader() {
  const shortlist = useShortlist();
  const { openBooking } = useBooking();
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);

  const nav = "label link-quiet !pb-1.5 text-ivory/90 hover:text-ivory";

  return (
    <>
      <header className="on-dark sticky top-0 z-40 border-b border-ivory/[0.14] bg-obsidian/[0.97] text-ivory">
        <div className="wrap grid h-[var(--header-h)] grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex items-center">
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="-ml-2 flex size-11 items-center justify-center lg:hidden">
              <IconMenu size={24} />
            </button>
            <nav aria-label="Primary" className="hidden items-center gap-10 lg:flex">
              <div className="group relative">
                <Link href="/#collections" className={nav}>
                  Collections
                </Link>
                <div className="invisible absolute -left-5 top-full pt-5 opacity-0 transition-opacity duration-200 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <ul className="min-w-64 border border-ivory/[0.14] bg-obsidian p-2">
                    {COLLECTIONS.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/collections/${c.slug}`} className="block px-4 py-2.5 font-serif text-[1.1rem] font-light text-ivory/90 transition-colors hover:text-champagne-light">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <Link href="/catalog" className={nav}>
                Catalogue
              </Link>
              <Link href="/#showroom" className={nav}>
                Showroom
              </Link>
            </nav>
          </div>

          <Link href="/" aria-label="Kulthiaa Jewel, home" className="block w-[9.25rem] justify-self-center py-3 text-ivory sm:w-[11.5rem]">
            <Wordmark className="w-full" title="" />
          </Link>

          <div className="flex items-center justify-end gap-2 sm:gap-6">
            <button type="button" onClick={() => setShortlistOpen(true)} aria-label={`Open shortlist, ${shortlist.length} ${shortlist.length === 1 ? "piece" : "pieces"}`} className="label link-quiet !pb-1.5 text-ivory/90 hover:text-ivory">
              Shortlist
              <span className="num text-champagne-light">{shortlist.length ? `(${shortlist.length})` : ""}</span>
            </button>
            <button type="button" onClick={() => openBooking()} className="btn btn-line-light btn-sm hidden md:inline-flex">
              Book a viewing
            </button>
          </div>
        </div>
      </header>

      <ShortlistSheet open={shortlistOpen} onClose={() => setShortlistOpen(false)} />

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Menu" tone="dark" panelClassName="max-w-none">
        <div className="on-dark flex h-full flex-col px-6 pb-8 pt-5">
          <div className="flex items-center justify-between">
            <span className="block w-36 text-ivory">
              <Wordmark className="w-full" title="" />
            </span>
            <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="-mr-2 flex size-11 items-center justify-center">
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
                  <Link href={`/collections/${c.slug}`} onClick={() => setMenuOpen(false)} className="block py-1.5 text-champagne-pale">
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
          <div className="mt-6 grid gap-4 border-t border-ivory/[0.14] pt-6">
            <button
              type="button"
              className="btn btn-ivory"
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
