import Link from "next/link";
import { IconMail, IconPhone, IconPin, IconWhatsApp } from "@/components/icons";
import { Wordmark } from "@/components/site/wordmark";
import { COLLECTIONS } from "@/lib/collections";
import { MAPS_DIRECTIONS_URL, SITE, VIEWING_HOURS } from "@/lib/site";

export function SiteFooter() {
  const linkClass = "inline-flex items-center gap-2.5 py-1.5 text-ivory/80 transition-colors hover:text-champagne-light";
  return (
    <footer className="on-dark bg-obsidian text-ivory">
      <div className="wrap grid gap-14 py-20 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <span className="block w-48 text-ivory">
            <Wordmark className="w-full" title="Kulthiaa Jewel" />
          </span>
          <p className="mt-6 max-w-xs font-serif text-[1.4rem] font-light leading-snug text-ivory/85">
            Private viewings at Pretoria Street, and on WhatsApp video for clients everywhere.
          </p>
        </div>

        <div>
          <h2 className="eyebrow">Visit</h2>
          <address className="mt-4 text-[0.9375rem] not-italic leading-relaxed text-ivory/80">
            {SITE.address.line1}
            <br />
            {SITE.address.line2}
            <br />
            {SITE.address.city} {SITE.address.pin}
          </address>
          <p className="mt-3 text-[0.9375rem] text-ivory/60">By appointment, {VIEWING_HOURS.summary}.</p>
          <a href={MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className={`${linkClass} mt-2`}>
            <IconPin size={18} /> Get directions
          </a>
        </div>

        <div>
          <h2 className="eyebrow">Speak with us</h2>
          <ul className="mt-4 text-[0.9375rem]">
            {SITE.phones.map((p) => (
              <li key={p.tel}>
                <a href={`tel:${p.tel}`} className={linkClass}>
                  <IconPhone size={18} /> {p.display}
                </a>
              </li>
            ))}
            <li>
              <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <IconWhatsApp size={18} /> WhatsApp
              </a>
            </li>
            <li>
              <a href={`mailto:${SITE.email}`} className={linkClass}>
                <IconMail size={18} /> {SITE.email}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="eyebrow">Collections</h2>
          <ul className="mt-4 text-[0.9375rem]">
            {COLLECTIONS.map((c) => (
              <li key={c.slug}>
                <Link href={`/collections/${c.slug}`} className={linkClass}>
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/catalog" className={linkClass}>
                Full catalogue
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ivory/[0.14]">
        <div className="wrap flex flex-col gap-3 py-6 text-[0.8125rem] text-ivory/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Design concept prepared for {SITE.legalName}. Not the official website.{" "}
            <a href={SITE.officialSite} target="_blank" rel="noopener noreferrer" className="link-quiet">
              Visit the official site
            </a>
            .
          </p>
          <Link href="/admin" className="link-quiet text-ivory/45 hover:text-ivory/80">
            Vault portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
