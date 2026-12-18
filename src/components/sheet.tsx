"use client";

import { AnimatePresence, m } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/format";
import { LUXURY_EASE, useMotionTier } from "@/lib/motion";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog. */
  label: string;
  /** "right" slides in from the edge (drawers). "center" rises in the middle (modals). */
  side?: "right" | "center";
  /** "dark" is the obsidian panel used by the mobile menu. */
  tone?: "light" | "dark";
  /** Classes for the panel, for example a max width. Do not pass background colours; use `tone`. */
  panelClassName?: string;
  children: ReactNode;
}

/**
 * A modal on the native <dialog> element, so focus trapping, Escape and an inert page come from the browser.
 * The dialog itself is a transparent frame; the scrim and the panel are Framer Motion layers that animate only
 * opacity and transform, and the dialog stays open until the exit animation has finished. No blur, anywhere.
 * Children mount only while open, which resets any wizard or form state each time.
 */
export function Sheet({ open, onClose, label, side = "right", tone = "light", panelClassName, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const tier = useMotionTier();
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (mounted && !d.open) d.showModal();
    if (!mounted && d.open) d.close();
  }, [mounted]);

  useEffect(() => {
    if (!open) return;
    const d = ref.current;
    d?.setAttribute("data-open", "");
    return () => d?.removeAttribute("data-open");
  }, [open]);

  const dur = tier === "full" ? 0.62 : 0.28;
  const panelInitial = side === "right" ? { x: "100%" } : { opacity: 0, y: 28 };
  const panelShown = side === "right" ? { x: "0%" } : { opacity: 1, y: 0 };
  const panelExit = side === "right" ? { x: "100%" } : { opacity: 0, y: 20 };

  return (
    <dialog
      ref={ref}
      className={cn("sheet", tone === "dark" && "sheet-dark", side === "right" ? "justify-end" : "items-center justify-center p-4")}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
    >
      <AnimatePresence onExitComplete={() => setMounted(false)}>
        {open && mounted ? (
          <>
            <m.div
              key="scrim"
              className="absolute inset-0 bg-obsidian/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: dur * 0.8, ease: LUXURY_EASE }}
              onClick={onClose}
              aria-hidden="true"
            />
            <m.div
              key="panel"
              className={cn(
                "relative",
                side === "right" ? "h-full w-full shadow-sheet" : "max-h-full w-full overflow-hidden shadow-plate",
                tone === "dark" ? "bg-obsidian text-ivory" : "bg-alabaster text-ink",
                panelClassName,
              )}
              initial={panelInitial}
              animate={panelShown}
              exit={panelExit}
              transition={{ duration: dur, ease: LUXURY_EASE }}
            >
              {children}
            </m.div>
          </>
        ) : null}
      </AnimatePresence>
    </dialog>
  );
}
