"use client";

import { useSyncExternalStore } from "react";

/**
 * Where the opening sequence is, shared between the curtain and the hero it reveals.
 *   off       no opening on this visit (repeat visit, other page, or the lite tier): show the page as it is
 *   covered   the curtain is up and the hero waits in its hidden state behind it
 *   revealing the curtain is lifting and the hero is settling in
 *   done      finished
 * The server always renders "off", so the markup is the finished page; the cover simply sits on top of it.
 */
export type OpeningPhase = "off" | "covered" | "revealing" | "done";

let phase: OpeningPhase = "off";
let started = false;
const listeners = new Set<() => void>();

function read(): OpeningPhase {
  if (!started && typeof document !== "undefined") {
    started = true;
    if (document.documentElement.dataset.opening === "play") phase = "covered";
  }
  return phase;
}

export function setOpeningPhase(next: OpeningPhase) {
  phase = next;
  started = true;
  listeners.forEach((l) => l());
}

export function useOpeningPhase(): OpeningPhase {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => "off",
  );
}
