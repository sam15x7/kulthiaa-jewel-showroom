"use client";

import { m, type Variants } from "framer-motion";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { LUXURY_EASE, useMotionTier } from "@/lib/motion";

type Tag = "h1" | "div" | "li" | "p" | "section" | "article" | "figure" | "h2" | "h3" | "ul" | "dl" | "span";

const VIEWPORT = { once: true, amount: 0.2 } as const;

function useVariants(y: number): Variants {
  const tier = useMotionTier();
  return useMemo<Variants>(
    () => ({
      hidden: { opacity: 0, y },
      shown: { opacity: 1, y: 0, transition: { duration: tier === "full" ? 1 : 0.55, ease: LUXURY_EASE } },
    }),
    [tier, y],
  );
}

const InGroup = createContext(false);

interface RevealProps {
  children: ReactNode;
  className?: string;
  as?: Tag;
  /** Seconds to wait once the element is in view. */
  delay?: number;
  /** Start offset in pixels. */
  y?: number;
}

/**
 * Fades and lifts into place when it first reaches 20% of the viewport, once. Inside a <RevealGroup> it
 * joins the group's stagger instead of watching the viewport itself. Only opacity and transform change.
 * The server renders the hidden state; reduced motion overrides it in CSS (see globals.css).
 */
export function Reveal({ children, className, as = "div", delay = 0, y = 24 }: RevealProps) {
  const variants = useVariants(y);
  const grouped = useContext(InGroup);
  const Tag = m[as] as typeof m.div;
  if (grouped) {
    return (
      <Tag data-reveal="" variants={variants} className={className}>
        {children}
      </Tag>
    );
  }
  return (
    <Tag
      data-reveal=""
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="shown"
      viewport={VIEWPORT}
      transition={delay ? { delay } : undefined}
    >
      {children}
    </Tag>
  );
}

/** Staggers its <Reveal> children (and any nested ones) across a grid or list. */
export function RevealGroup({
  children,
  className,
  as = "div",
  stagger = 0.09,
}: {
  children: ReactNode;
  className?: string;
  as?: Tag;
  stagger?: number;
}) {
  const tier = useMotionTier();
  const Tag = m[as] as typeof m.div;
  const variants = useMemo<Variants>(
    () => ({ hidden: {}, shown: { transition: { staggerChildren: tier === "full" ? stagger : 0.03 } } }),
    [tier, stagger],
  );
  return (
    <InGroup.Provider value>
      <Tag className={className} variants={variants} initial="hidden" whileInView="shown" viewport={VIEWPORT}>
        {children}
      </Tag>
    </InGroup.Provider>
  );
}
