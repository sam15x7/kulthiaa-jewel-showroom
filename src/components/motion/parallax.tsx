"use client";

import { m, useMotionValue, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { useMotionTier } from "@/lib/motion";

/** Feeds a motion value from the scroll position of `target`. Mounted only on the full tier. */
function ScrollDriver({
  target,
  out,
  from,
  to,
}: {
  target: React.RefObject<HTMLElement | null>;
  out: MotionValue<number>;
  from: number;
  to: number;
}) {
  const { scrollYProgress } = useScroll({ target, offset: ["start end", "end start"] });
  const mapped = useTransform(scrollYProgress, [0, 1], [from, to]);
  useEffect(() => {
    out.set(mapped.get());
    return mapped.on("change", (v) => out.set(v));
  }, [mapped, out]);
  return null;
}

/**
 * Wraps media in a layer that drifts with the scroll. The layer always renders, so switching tiers never
 * remounts the picture; only the full tier attaches a scroll listener (useScroll), and it only works while
 * the page is actually scrolling.
 *
 *   mode "y"     translateY from `from` to `to` pixels
 *   mode "scale" scale from `from` to `to`
 */
export function Parallax({
  children,
  className,
  mode = "y",
  from = 0,
  to = 70,
  /** Element whose position drives the effect. Defaults to the layer's own parent frame. */
  frameClassName,
}: {
  children: ReactNode;
  className?: string;
  mode?: "y" | "scale";
  from?: number;
  to?: number;
  frameClassName?: string;
}) {
  const tier = useMotionTier();
  const frame = useRef<HTMLDivElement>(null);
  const value = useMotionValue(from);
  return (
    <div ref={frame} className={frameClassName}>
      <m.div className={className} style={mode === "y" ? { y: value } : { scale: value }}>
        {children}
      </m.div>
      {tier === "full" ? <ScrollDriver target={frame} out={value} from={from} to={to} /> : null}
    </div>
  );
}
