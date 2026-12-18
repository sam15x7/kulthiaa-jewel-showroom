"use client";

import { m, type Variants } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { BookButton } from "@/components/booking/book-button";
import { Parallax } from "@/components/motion/parallax";
import { HERO_IMAGES, heroImage } from "@/lib/assets";
import { LUXURY_EASE } from "@/lib/motion";
import { useOpeningPhase } from "@/lib/opening";

const LINES = ["Jewellery made", "to be handed down"];

const snap = { duration: 0 };
const settle: Variants = {
  hidden: { scale: 1.09, transition: snap },
  shown: { scale: 1.02, transition: { duration: 1.8, ease: LUXURY_EASE } },
};
const headline: Variants = { hidden: { transition: snap }, shown: { transition: { staggerChildren: 0.11, delayChildren: 0.15 } } };
const line: Variants = {
  hidden: { y: "105%", transition: snap },
  shown: { y: "0%", transition: { duration: 1.1, ease: LUXURY_EASE } },
};
const rest: Variants = { hidden: { transition: snap }, shown: { transition: { staggerChildren: 0.09, delayChildren: 0.6 } } };
const rise: Variants = {
  hidden: { opacity: 0, y: 18, transition: snap },
  shown: { opacity: 1, y: 0, transition: { duration: 0.9, ease: LUXURY_EASE } },
};

/**
 * Full-bleed obsidian. The photograph is the house's own banner, toned to the same black and feathered to
 * transparent on every edge in the file itself (scripts/build-hero.mjs), so it melts into the page with no seam
 * at any width and nothing but transform and opacity ever animates.
 *
 * The page the server sends is the finished hero. On the first visit of a session the curtain sits on top of it, the
 * hero steps back to its hidden state behind the curtain, and then settles in as the curtain lifts.
 */
export function Hero() {
  const phase = useOpeningPhase();
  const state = phase === "covered" ? "hidden" : "shown";
  const image = heroImage("obsidian") ?? HERO_IMAGES[0];

  return (
    <section aria-label="Introduction" className="on-dark relative overflow-hidden bg-obsidian text-ivory lg:flex lg:h-[max(36rem,40vw)] lg:items-center">
      <div className="relative aspect-[4/3] overflow-hidden sm:aspect-[2/1] lg:absolute lg:inset-0 lg:aspect-auto">
        <Parallax className="absolute inset-0" frameClassName="absolute inset-0" mode="y" from={0} to={70}>
          <m.div className="absolute inset-0 origin-[72%_50%]" variants={settle} initial={false} animate={state}>
            {image ? (
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(min-width: 1600px) 1600px, 100vw"
                quality={85}
                preload
                fetchPriority="high"
                className="object-cover object-[84%_50%] lg:object-[100%_50%]"
              />
            ) : null}
          </m.div>
        </Parallax>
        {/* A soft vignette in the page's own black: no edge to see, even where the picture's feathering ends. */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_100%_at_72%_50%,transparent_55%,#0B0A09_100%)] lg:bg-[linear-gradient(90deg,#0B0A09_0%,rgb(11_10_9/0.72)_24%,rgb(11_10_9/0.18)_46%,transparent_62%)]"
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-obsidian to-transparent lg:hidden" aria-hidden="true" />
      </div>

      <div className="wrap relative pb-20 pt-2 sm:pb-24 lg:py-0">
        <m.p className="eyebrow hero-in" style={{ "--i": 0 } as React.CSSProperties} variants={rise} initial={false} animate={state}>
          Fine jewellery, Kolkata
        </m.p>
        <m.h1 className="display mt-6 text-[clamp(2.7rem,8.6vw,4.1rem)] text-ivory lg:text-[clamp(3.2rem,4.6vw,5.6rem)]" variants={headline} initial={false} animate={state}>
          {LINES.map((text, i) => (
            <span key={text} className="block overflow-hidden pb-[0.12em]">
              <m.span className="hero-in block" style={{ "--i": i + 1 } as React.CSSProperties} variants={line}>
                {text}
              </m.span>
            </span>
          ))}
        </m.h1>
        <m.div variants={rest} initial={false} animate={state}>
          <m.p className="hero-in mt-7 max-w-[28rem] text-[1.0625rem] leading-relaxed text-ivory/80" style={{ "--i": 3 } as React.CSSProperties} variants={rise}>
            Diamond, gold, polki and kundan, shown in private at our Pretoria Street showroom in Kolkata, or live on a WhatsApp video call wherever you are.
          </m.p>
          <m.div className="hero-in mt-9 flex flex-wrap items-center gap-3" style={{ "--i": 4 } as React.CSSProperties} variants={rise}>
            <BookButton className="btn btn-ivory">Request a private viewing</BookButton>
            <Link href="/catalog" className="btn btn-line-light">
              Browse the catalogue
            </Link>
          </m.div>
        </m.div>
      </div>
    </section>
  );
}
