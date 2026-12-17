"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/format";

/** A labelled boxed field used by every portal form. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="field-label mb-1.5">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-[0.8125rem] font-medium text-oxblood">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-[0.8125rem] leading-snug text-stone">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Header row of a panel: title and a one-line description on the left, actions on the right. */
export function PanelHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h2 className="font-serif text-[2rem] leading-tight text-obsidian">{title}</h2>
        {description ? <p className="mt-1 max-w-2xl text-[0.9375rem] text-stone">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

/** Small neutral label such as "Sample" or "From storefront". */
export function Tag({ tone = "quiet", children }: { tone?: "quiet" | "gold"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-1.5 py-0.5 text-[0.75rem] font-semibold leading-none",
        tone === "gold" ? "bg-champagne-pale text-champagne-deep" : "bg-bone text-stone",
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-linen bg-white/60 px-6 py-14 text-center">
      <p className="font-serif text-[1.5rem] text-obsidian">{title}</p>
      {children ? <p className="mx-auto mt-2 max-w-md text-[0.9375rem] text-stone">{children}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** Square-cornered icon button used in tables and cards. */
export function IconButton({
  label,
  onClick,
  children,
  className,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-sm border border-linen bg-white text-ink transition-colors hover:border-champagne-deep hover:text-champagne-deep",
        className,
      )}
    >
      {children}
    </button>
  );
}
