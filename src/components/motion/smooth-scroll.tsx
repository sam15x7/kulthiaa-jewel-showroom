"use client";

import { cancelFrame, frame } from "framer-motion";
import { useEffect } from "react";
import { useMotionTier } from "@/lib/motion";

/**
 * Lenis inertial scrolling for the storefront, on the full motion tier only (the portal never mounts it, and
 * the lite tier keeps native scrolling, so Lenis is not even downloaded there).
 *
 * Lenis is stepped from Framer Motion's own frame loop, so scroll position and scroll-linked transforms are
 * computed in the same frame. The loop only runs while Lenis is animating: it starts on wheel, key or click
 * and stops itself when the scroll settles, so an idle page costs nothing.
 */
export function SmoothScroll() {
  const tier = useMotionTier();

  useEffect(() => {
    if (tier !== "full") return;
    let disposed = false;
    let cleanup = () => {};

    void import("lenis").then(({ default: Lenis }) => {
      if (disposed) return;
      const lenis = new Lenis({
        lerp: 0.085,
        smoothWheel: true,
        wheelMultiplier: 1,
        anchors: true,
        autoRaf: false,
        // Dialogs and their panels scroll natively.
        prevent: (node) => Boolean(node.closest("dialog")),
      });

      let running = false;
      const tick = ({ timestamp }: { timestamp: number }) => {
        lenis.raf(timestamp);
        if (!(lenis as unknown as { isAnimating: boolean }).isAnimating) sleep();
      };
      const wake = () => {
        if (running || disposed) return;
        running = true;
        // Lenis measures elapsed time from its last frame; after a long rest, start from one frame ago.
        (lenis as unknown as { time: number }).time = performance.now() - 1000 / 60;
        frame.update(tick, true);
      };
      const sleep = () => {
        if (!running) return;
        running = false;
        cancelFrame(tick);
      };

      const events = ["wheel", "keydown", "click", "hashchange"] as const;
      // Registered after Lenis's own listeners, so by the time these run it has already set its target.
      events.forEach((e) => window.addEventListener(e, wake, { passive: true }));

      // Page changes and programmatic scrolls (route changes land at the top) are plain scroll events.
      const onScroll = () => {
        if (!(lenis as unknown as { isAnimating: boolean }).isAnimating) lenis.resize();
      };
      window.addEventListener("resize", onScroll, { passive: true });

      cleanup = () => {
        events.forEach((e) => window.removeEventListener(e, wake));
        window.removeEventListener("resize", onScroll);
        sleep();
        lenis.destroy();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [tier]);

  return null;
}
