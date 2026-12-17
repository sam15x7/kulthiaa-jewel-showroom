import Image from "next/image";
import Link from "next/link";
import { BookButton } from "@/components/booking/book-button";
import { HERO_IMAGES, heroImage } from "@/lib/assets";

const LINES = ["Jewellery made", "to be handed down"];

/**
 * The house's own couture banner is composed with its jewels on the right and open midnight blue on
 * the left, so the headline sits in the open half instead of over the stones. From the xl
 * breakpoint the hero takes the banner's proportions (its height is 1/2.55 of the width, never under 34rem)
 * and the copy overlays the empty side. Below that the photograph is shown first, under a solid midnight
 * header, and the copy follows on the same canvas.
 *
 * The height is set directly. Combining aspect-ratio with min-height makes the browser widen the box to keep
 * the ratio, which pushed this section 107px past the viewport at 1280px wide.
 */
export function Hero() {
  const image = heroImage("couture") ?? HERO_IMAGES[0];
  return (
    <section
      aria-label="Introduction"
      className="relative overflow-hidden bg-midnight text-ivory xl:-mt-[var(--header-h)] xl:flex xl:h-[max(34rem,39.2vw)] xl:items-center"
    >
      <div className="relative aspect-[16/10] sm:aspect-[2/1] xl:absolute xl:inset-0 xl:aspect-auto">
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="100vw"
            quality={85}
            preload
            fetchPriority="high"
            className="hero-settle object-cover object-[100%_50%]"
          />
        ) : null}
        {/* Below xl the photograph melts into the header above it and the canvas the copy sits on. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/6 bg-gradient-to-b from-midnight to-transparent xl:hidden" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-midnight to-transparent xl:hidden" aria-hidden="true" />
      </div>

      <div className="wrap relative pb-16 pt-4 sm:pb-20 xl:py-0 xl:pt-[var(--header-h)]">
        <h1 className="display text-[clamp(2.6rem,8.6vw,4rem)] text-ivory xl:text-[clamp(3rem,4.2vw,5.2rem)]">
          {LINES.map((line, i) => (
            <span key={line} className="rise-mask">
              <span className="rise" style={{ "--i": i } as React.CSSProperties}>
                {line}
              </span>
            </span>
          ))}
        </h1>
        <p className="fade-late mt-6 max-w-[28rem] text-[1.0625rem] leading-relaxed text-ivory/85 xl:mt-7">
          Diamond, gold, polki and kundan, shown in private at our Pretoria Street showroom in Kolkata, or live on a
          WhatsApp video call wherever you are.
        </p>
        <div className="fade-late mt-8 flex flex-wrap items-center gap-3 xl:mt-9">
          <BookButton className="btn btn-gold">Book a private viewing</BookButton>
          <Link href="/catalog" className="btn btn-line-light">
            Browse the catalogue
          </Link>
        </div>
      </div>
    </section>
  );
}
