"use client";

import { useSyncExternalStore } from "react";

/** The one easing curve for every transition: slow, heavy, velvet deceleration. Never a spring. */
export const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;
/** Only the curtain uses this: it needs to leave as it arrived, with weight at both ends. */
export const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const;

/**
 * "full" runs smooth scrolling, scroll-linked parallax and the opening curtain.
 * "lite" is native scrolling and short opacity/transform transitions only.
 * The tier is decided once, before first paint, by the inline script in <head> (see head-script.tsx):
 * 4 cores or fewer, 4 GB or less, reduced motion, a touch-first device or Save-Data all choose lite.
 */
export type MotionTier = "full" | "lite";

const noop = () => () => {};

export function useMotionTier(): MotionTier {
  return useSyncExternalStore<MotionTier>(
    noop,
    () => (document.documentElement.dataset.tier === "full" ? "full" : "lite"),
    () => "lite",
  );
}
