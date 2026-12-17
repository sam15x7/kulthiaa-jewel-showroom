"use client";

import { useState } from "react";
import { IconPin } from "@/components/icons";
import { Lattice } from "@/components/lattice";
import { MAPS_EMBED_URL, SITE } from "@/lib/site";

/**
 * Click-to-load map. Nothing is requested from Google until the visitor asks for it,
 * which keeps the page fast and private by default.
 */
export function MapEmbed() {
  const [shown, setShown] = useState(false);

  if (shown) {
    return (
      <iframe
        title="Map showing Kulthiaa Jewel at 3 Pretoria Street, Kolkata"
        src={MAPS_EMBED_URL}
        className="h-full w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    );
  }

  return (
    <div className="relative flex h-full flex-col items-start justify-between gap-6 bg-velvet p-7 text-ivory sm:p-9">
      {/* The showroom front's lattice, fading out behind the address. */}
      <Lattice />
      <div
        className="absolute inset-0 bg-gradient-to-r from-velvet from-40% via-velvet/85 via-60% to-velvet/10 max-sm:via-velvet/95 max-sm:to-velvet/60"
        aria-hidden="true"
      />
      <IconPin size={30} className="relative shrink-0 text-champagne" strokeWidth={1.2} />
      <div className="relative">
        <p className="font-serif text-[1.7rem] leading-tight">
          {SITE.address.line1}, {SITE.address.line2}
        </p>
        <p className="mt-1 text-ivory/70">
          {SITE.address.city} {SITE.address.pin}
        </p>
        <button type="button" onClick={() => setShown(true)} className="btn btn-line-light btn-sm mt-6">
          Show the map
        </button>
        <p className="mt-3 text-[0.75rem] text-ivory/50">Loads an embedded Google map.</p>
      </div>
    </div>
  );
}
