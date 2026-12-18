"use client";

import { animate } from "framer-motion/dom";
import { useEffect } from "react";
import { CURTAIN_EASE, LUXURY_EASE } from "@/lib/motion";
import { setOpeningPhase } from "@/lib/opening";

let generation = 0;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Plays the opening once per browser session, in about 1.5 seconds:
 *   0 ms      monogram fades in and its tracking tightens; a champagne hairline draws out from the centre (550 ms)
 *   650 ms    the curtain lifts (850 ms); the hero starts to settle and its copy rises as it passes
 * It only animates transform and opacity, apart from the monogram's tracking, a one-off on one line of text.
 * Nothing runs afterwards: the director removes the cover and goes quiet.
 */
export function OpeningDirector() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.opening !== "play") return;
    const cover = document.querySelector<HTMLElement>("[data-opening-cover]");
    const mark = document.querySelector<HTMLElement>("[data-opening-mark]");
    const line = document.querySelector<HTMLElement>("[data-opening-line]");
    const name = mark?.querySelector<SVGTextElement>("[data-wordmark='name']");
    if (!cover || !mark || !line) {
      root.removeAttribute("data-opening");
      setOpeningPhase("off");
      return;
    }

    try {
      sessionStorage.setItem("kj-opening", "1");
    } catch {
      /* private mode: the curtain may play again on the next visit, which is harmless */
    }

    const mine = ++generation;
    let cancelled = false;
    const finish = () => {
      root.removeAttribute("data-opening");
      cover.style.display = "none";
      setOpeningPhase("done");
    };

    void (async () => {
      setOpeningPhase("covered");
      if (name) void animate(name, { letterSpacing: ["0.46em", "0.3em"] }, { duration: 1, ease: LUXURY_EASE });
      void animate(mark, { opacity: [0, 1] }, { duration: 0.6, ease: LUXURY_EASE });
      await animate(line, { transform: ["scaleX(0)", "scaleX(1)"] }, { duration: 0.55, ease: LUXURY_EASE });
      await wait(100);
      if (cancelled) return;
      setOpeningPhase("revealing");
      await animate(cover, { transform: ["translateY(0%)", "translateY(-100%)"] }, { duration: 0.85, ease: CURTAIN_EASE });
      if (!cancelled) finish();
    })();

    return () => {
      cancelled = true;
      // Strict Mode runs effects twice in development: only close the opening if no newer run took over.
      setTimeout(() => {
        if (mine === generation) finish();
      }, 60);
    };
  }, []);

  return null;
}
