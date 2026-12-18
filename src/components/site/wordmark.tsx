import { cn } from "@/lib/format";

/**
 * The KULTHIAA JEWEL wordmark, drawn as vector text on a fixed 360 x 84 canvas with room to spare on every
 * side, so it can be sized by width alone and never clips. Cormorant Garamond light, widely tracked, with the
 * second word set small between two champagne hairlines. Colour follows `currentColor`.
 */
export function Wordmark({ className, title = "Kulthiaa Jewel" }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 360 84"
      role="img"
      aria-label={title}
      overflow="visible"
      className={cn("block h-auto select-none", className)}
      fill="currentColor"
    >
      <text
        data-wordmark="name"
        x="186"
        y="44"
        textAnchor="middle"
        fontSize="40"
        fontWeight="300"
        style={{ fontFamily: "var(--font-serif)", letterSpacing: "0.3em" }}
      >
        KULTHIAA
      </text>
      <line x1="58" y1="68" x2="132" y2="68" stroke="#b5945b" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <line x1="228" y1="68" x2="302" y2="68" stroke="#b5945b" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <text
        x="182"
        y="73"
        textAnchor="middle"
        fontSize="13"
        fontWeight="400"
        style={{ fontFamily: "var(--font-sans)", letterSpacing: "0.62em" }}
      >
        JEWEL
      </text>
    </svg>
  );
}
