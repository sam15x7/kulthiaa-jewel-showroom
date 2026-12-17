"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/format";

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
 * A modal built on the native <dialog> element, so focus trapping, Escape handling and
 * making the rest of the page inert come from the browser. Children mount only while open,
 * which resets any wizard or form state each time it is opened.
 */
export function Sheet({ open, onClose, label, side = "right", tone = "light", panelClassName, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cn("sheet", side === "right" ? "justify-end" : "items-center justify-center p-4")}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open ? (
        <div
          className={cn(
            side === "right" ? "sheet-right h-full w-full shadow-sheet" : "sheet-center max-h-full w-full overflow-hidden shadow-plate",
            tone === "dark" ? "bg-obsidian text-ivory" : "bg-ivory text-ink",
            panelClassName,
          )}
        >
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
