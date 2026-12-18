"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { IconClose } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { cn } from "@/lib/format";

export function Field({ label, htmlFor, hint, error, className, children }: { label: string; htmlFor: string; hint?: ReactNode; error?: string | null; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="field-label mb-1.5 block">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-[0.8125rem] text-[#8a2f2f]">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[0.8125rem] leading-snug text-stone">{hint}</p>
      ) : null}
    </div>
  );
}

export function PanelHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h2 className="font-serif text-[2.1rem] font-light leading-tight tracking-[-0.02em] text-obsidian">{title}</h2>
        {description ? <p className="mt-1 max-w-2xl text-[0.9375rem] text-stone">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

/** The tracked champagne tag used for anything that needs a person ("ACTION REQUIRED"). */
export function Tag({ tone = "quiet", children }: { tone?: "quiet" | "gold" | "ink"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "label inline-flex items-center border px-2 py-1 !text-[0.5625rem] leading-none",
        tone === "gold" && "border-champagne text-champagne-deep",
        tone === "ink" && "border-obsidian bg-obsidian text-ivory",
        tone === "quiet" && "border-obsidian/15 text-stone",
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-obsidian/10 bg-alabaster px-6 py-14 text-center">
      <p className="font-serif text-[1.6rem] font-light text-obsidian">{title}</p>
      {children ? <p className="mx-auto mt-2 max-w-md text-[0.9375rem] text-stone">{children}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="border border-obsidian/10 bg-alabaster px-6 py-14 text-center" aria-busy="true">
      <p className="label !text-[0.625rem] text-stone">{label}</p>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="border border-[#8a2f2f]/40 bg-[#8a2f2f]/5 px-4 py-3 text-[0.875rem] text-[#8a2f2f]">
      {children}
    </p>
  );
}

/** Alabaster drawer used by every editor: slides in from the edge, hairline inputs, a quiet header and a sticky footer. */
export function Drawer({
  open,
  onClose,
  title,
  eyebrow,
  footer,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  footer?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={title} panelClassName={wide ? "max-w-[44rem]" : "max-w-[32rem]"}>
      <div className="flex h-full flex-col bg-alabaster">
        <header className="flex items-start justify-between gap-4 border-b border-obsidian/10 px-6 py-5">
          <div>
            {eyebrow ? <p className="label !text-[0.625rem] text-champagne-deep">{eyebrow}</p> : null}
            <h2 className="mt-1 font-serif text-[1.8rem] font-light leading-tight tracking-[-0.01em] text-obsidian">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-10 items-center justify-center text-obsidian hover:text-champagne-deep">
            <IconClose size={20} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer ? <footer className="border-t border-obsidian/10 px-6 py-4">{footer}</footer> : null}
      </div>
    </Sheet>
  );
}

/** A 48 x 48 hairline thumbnail with an SKU-initials fallback, so a row without a photograph still has a mark. */
export function Thumb({ src, sku, alt }: { src?: string; sku: string; alt?: string }) {
  return (
    <span className="relative block size-12 shrink-0 overflow-hidden border border-obsidian/10 bg-ivory">
      {src ? (
        <Image src={src} alt={alt ?? ""} width={48} height={48} sizes="48px" quality={60} loading="lazy" className="size-full object-contain mix-blend-multiply" />
      ) : (
        <span className="grid size-full place-items-center font-serif text-[0.95rem] font-light text-champagne-deep" aria-hidden="true">
          {sku.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export const th = "label !text-[0.5625rem] border-b border-obsidian/15 px-4 py-3 text-left font-medium text-stone whitespace-nowrap";
export const td = "border-b border-obsidian/10 px-4 py-3 align-middle text-[0.9375rem] text-obsidian";
