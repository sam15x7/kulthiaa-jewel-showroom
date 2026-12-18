import Image from "next/image";
import { BookButton } from "@/components/booking/book-button";
import { IconExternal, IconMail, IconPhone, IconWhatsApp } from "@/components/icons";
import { Parallax } from "@/components/motion/parallax";
import { Reveal } from "@/components/motion/reveal";
import { MapEmbed } from "@/components/home/map-embed";
import { SHOWROOM_IMAGES } from "@/lib/assets";
import { MAPS_DIRECTIONS_URL, SITE, VIEWING_HOURS } from "@/lib/site";

/**
 * The showroom's public Google Maps listing has one photograph: the entrance, a wide frame of the
 * illuminated sign, the amber lattice wall, two lit display windows and the glass doors. It is shown
 * whole on wide screens, and cropped to the sign and first window on narrow ones, rather than
 * padded out with jewellery pictures that are not of the showroom.
 */
export function ShowroomSection() {
  const [front] = SHOWROOM_IMAGES;
  const linkClass = "inline-flex items-center gap-3 py-1.5 text-obsidian transition-colors hover:text-champagne-deep";

  return (
    <section id="showroom" className="cv-auto bg-ivory py-28 sm:py-36">
      <div className="wrap">
        {front ? (
          <figure>
            <div className="relative aspect-[4/3] overflow-hidden bg-obsidian sm:aspect-[2.2/1] lg:aspect-[2.81/1]">
              <Parallax mode="scale" from={1.08} to={1} className="absolute inset-0" frameClassName="absolute inset-0">
                <Image
                  src={front.src}
                  alt={front.alt}
                  fill
                  sizes="(min-width: 1440px) 1312px, 94vw"
                  quality={85}
                  loading="lazy"
                  className="object-cover object-[8%_50%] sm:object-[32%_50%] lg:object-center"
                />
              </Parallax>
            </div>
            <figcaption className="label mt-4 max-w-3xl !text-[0.625rem] !normal-case !tracking-[0.04em] text-stone">
              The entrance on Pretoria Street. {front.credit ?? "Photograph from kulthiaajewel.com."}
            </figcaption>
          </figure>
        ) : null}

        <div className="mt-16 grid gap-14 lg:mt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
          <div>
            <Reveal as="h2" className="display text-[clamp(2.5rem,5.2vw,4.5rem)] text-obsidian">The Pretoria Street showroom</Reveal>
            <address className="mt-7 font-serif text-[1.6rem] font-light not-italic leading-snug text-obsidian">
              {SITE.address.line1}
              <br />
              {SITE.address.line2}
              <br />
              {SITE.address.city} {SITE.address.pin}
            </address>
            <p className="mt-5 max-w-md text-[1rem] leading-relaxed text-stone">
              Private viewings are by appointment, {VIEWING_HOURS.summary}. Video consultations run every
              day, at an hour that suits where you are.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <BookButton intent={{ mode: "showroom" }} className="btn btn-ink">
                Book a visit
              </BookButton>
              <BookButton intent={{ mode: "video" }} className="btn btn-line">
                Book a video call
              </BookButton>
            </div>
          </div>

          <ul className="border-t border-obsidian/10 pt-6 text-[0.9375rem] lg:mt-3">
            {SITE.phones.map((p) => (
              <li key={p.tel}>
                <a href={`tel:${p.tel}`} className={linkClass}>
                  <IconPhone size={18} /> {p.display}
                </a>
              </li>
            ))}
            <li>
              <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <IconWhatsApp size={18} /> Message on WhatsApp
              </a>
            </li>
            <li>
              <a href={`mailto:${SITE.email}`} className={linkClass}>
                <IconMail size={18} /> {SITE.email}
              </a>
            </li>
            <li>
              <a href={MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <IconExternal size={18} /> Get directions on Google Maps
              </a>
            </li>
          </ul>
        </div>

        <div className="mt-16 h-[20rem] overflow-hidden bg-obsidian sm:h-auto sm:aspect-[21/9]">
          <MapEmbed />
        </div>
      </div>
    </section>
  );
}
