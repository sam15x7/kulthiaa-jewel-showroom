import type { ReactNode } from "react";
import { cn } from "@/lib/format";

/**
 * The house arch: a pointed mehrab niche, the one signature shape in the design.
 * Coordinates are in objectBoundingBox units, so any element with the `.arch` class
 * (or <ArchFrame>) is clipped to it at any size.
 */
export const ARCH_PATH = "M0,1 L0,0.4 C0,0.21 0.3,0.09 0.5,0 C0.7,0.09 1,0.21 1,0.4 L1,1 Z";

/** Rendered once in the root layout. Referenced by `clip-path: url(#kj-arch)`. */
export function ArchDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
      <defs>
        <clipPath id="kj-arch" clipPathUnits="objectBoundingBox">
          <path d={ARCH_PATH} />
        </clipPath>
      </defs>
    </svg>
  );
}

interface ArchFrameProps {
  children: ReactNode;
  /** Sizing classes, usually an aspect ratio, for example "aspect-[3/4]". */
  className?: string;
  /** Draws a fine inlaid line inside the arch. */
  outline?: boolean;
  /** Line colour. "gold" for light surfaces and photographs, "ivory" over dark ones. */
  tone?: "gold" | "ivory";
}

export function ArchFrame({ children, className, outline = true, tone = "gold" }: ArchFrameProps) {
  return (
    <div className={cn("relative", className)}>
      <div className="arch absolute inset-0 overflow-hidden bg-bone">{children}</div>
      {outline ? (
        <svg
          className="pointer-events-none absolute inset-[0.7rem] h-[calc(100%-1.4rem)] w-[calc(100%-1.4rem)]"
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d={ARCH_PATH}
            fill="none"
            stroke={tone === "gold" ? "#c5a467" : "rgba(250,247,242,0.75)"}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
    </div>
  );
}
