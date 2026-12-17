import { cn } from "@/lib/format";

/**
 * A basket-weave of bars, after the amber lattice that clads the Pretoria Street showroom front.
 * It stands in for photography where the house has no listed pieces yet, so an empty collection
 * still looks like part of the same showroom.
 *
 * The pattern is defined once in the root layout (<LatticeDefs/>); <Lattice/> paints it.
 */
const BARS = [1, 6.5, 12];

export function LatticeDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
      <defs>
        <pattern id="kj-weave" width="32" height="32" patternUnits="userSpaceOnUse">
          <g fill="#c5a467" fillOpacity="0.5">
            {BARS.map((o) => (
              <g key={o}>
                {/* Top left: horizontal. Top right: vertical. Bottom left: vertical. Bottom right: horizontal. */}
                <rect x="1" y={o} width="14" height="3" />
                <rect x={16 + o} y="1" width="3" height="14" />
                <rect x={o} y="17" width="3" height="14" />
                <rect x="17" y={16 + o} width="14" height="3" />
              </g>
            ))}
          </g>
        </pattern>
      </defs>
    </svg>
  );
}

/** Fills its positioned parent with the weave. Put a gradient over it where text needs a quiet ground. */
export function Lattice({ className }: { className?: string }) {
  return (
    <svg className={cn("absolute inset-0 h-full w-full", className)} aria-hidden="true" focusable="false">
      <rect width="100%" height="100%" fill="url(#kj-weave)" />
    </svg>
  );
}
