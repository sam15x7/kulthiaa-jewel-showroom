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

export function Heritage() {
  return (
    <section id="heritage" className="bg-ivory py-24 sm:py-32">
      <div className="wrap">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-x-16">
          <p className="lede text-[clamp(2.1rem,4.6vw,3.9rem)] font-light leading-[1.14] text-obsidian lg:col-span-8">
            Kulthiaa Jewel celebrates women who are the real epitome of grace.
          </p>
          <p className="max-w-md text-[1.0625rem] leading-relaxed text-stone lg:col-span-4 lg:pb-3">
            The story of grace has a journey, and the house believes that journey is entwined with jewellery. Every jewel
            begins with creativity meeting passion, and a design given its soul.
          </p>
        </div>

        <dl className="mt-20 grid gap-x-12 gap-y-10 border-t border-linen pt-10 md:grid-cols-3">
          {POINTS.map((p) => (
            <div key={p.title}>
              <dt className="font-serif text-[1.6rem] leading-tight text-obsidian">{p.title}</dt>
              <dd className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-stone">{p.body}</dd>
            </div>
          ))}
        </dl>

        <figure className="mt-20 max-w-4xl sm:mt-24">
          <blockquote className="font-serif text-[clamp(1.6rem,3vw,2.5rem)] font-light italic leading-[1.3] text-champagne-deep">
            <p>
              “Our vision is to create a luxurious experience of haute couture jewellery in an unconventional style.”
            </p>
          </blockquote>
          <figcaption className="mt-4 text-[0.875rem] text-stone">The house’s vision, in its own words</figcaption>
        </figure>
      </div>
    </section>
  );
}
