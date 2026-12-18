"use client";

import { useState } from "react";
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
    <div className="on-dark relative flex h-full flex-col items-start justify-between gap-6 bg-obsidian p-7 text-ivory sm:p-10">
      <span className="h-px w-12 bg-champagne" aria-hidden="true" />
      <div>
        <p className="font-serif text-[1.9rem] font-light leading-tight">
          {SITE.address.line1}, {SITE.address.line2}
        </p>
        <p className="mt-1 text-ivory/70">
          {SITE.address.city} {SITE.address.pin}
        </p>
        <button type="button" onClick={() => setShown(true)} className="btn btn-line-light btn-sm mt-7">
          Show the map
        </button>
        <p className="mt-3 text-[0.75rem] text-ivory/50">Loads an embedded Google map.</p>
      </div>
    </div>
  );
}
