/**
 * The words are the house's own, taken from the About page on kulthiaajewel.com and edited only for
 * grammar ("woman" becomes "women", "lasts" becomes "last"). The last point is the brief's: how a
 * viewing works. Nothing here is invented history.
 */
const POINTS = [
  {
    title: "From diamonds to design",
    body: "The house began as a diamond merchant and grew into designing jewellery for women who have their own identity and wear it with grace and style.",
  },
  {
    title: "Couture and heirloom",
    body: "Every piece is meant to be unique, to suit the sensibilities of the contemporary woman, and to last a lifetime and the generations that follow.",
  },
  {
    title: "Seen in private, or on video",
    body: "Pieces are brought out for you at Pretoria Street by appointment, or shown live on a WhatsApp video call for families in Mumbai, London, Dubai and beyond.",
  },
];

import { Reveal, RevealGroup } from "@/components/motion/reveal";

export function Heritage() {
  return (
    <section id="heritage" className="cv-auto bg-ivory py-28 sm:py-36">
      <div className="wrap">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-x-16">
          <Reveal as="p" className="lede text-[clamp(2.1rem,4.6vw,3.9rem)] leading-[1.14] text-obsidian lg:col-span-8">
            Kulthiaa Jewel celebrates women who are the real epitome of grace.
          </Reveal>
          <Reveal as="p" delay={0.12} className="max-w-md text-[1.0625rem] leading-relaxed text-stone lg:col-span-4 lg:pb-3">
            The story of grace has a journey, and the house believes that journey is entwined with jewellery. Every jewel
            begins with creativity meeting passion, and a design given its soul.
          </Reveal>
        </div>

        <RevealGroup as="dl" className="mt-20 grid gap-x-12 gap-y-10 border-t border-obsidian/10 pt-10 md:grid-cols-3">
          {POINTS.map((p) => (
            <Reveal key={p.title}>
              <dt className="font-serif text-[1.7rem] font-light leading-tight text-obsidian">{p.title}</dt>
              <dd className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-stone">{p.body}</dd>
            </Reveal>
          ))}
        </RevealGroup>

        <Reveal as="figure" className="mt-24 max-w-4xl sm:mt-28">
          <blockquote className="font-serif text-[clamp(1.7rem,3.2vw,2.7rem)] font-light italic leading-[1.3] text-champagne-deep">
            <p>
              “Our vision is to create a luxurious experience of haute couture jewellery in an unconventional style.”
            </p>
          </blockquote>
          <figcaption className="label mt-5 !text-[0.625rem] text-stone">The house’s vision, in its own words</figcaption>
        </Reveal>
      </div>
    </section>
  );
}
