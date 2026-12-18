import type { Metadata } from "next";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import { Reveal } from "@/components/motion/reveal";
import { getCatalog } from "@/server/catalog";

export const metadata: Metadata = {
  title: "The catalogue",
  description: "Diamond, gold, polki and kundan jewellery from Kulthiaa Jewel, Kolkata, listed by SKU and price in rupees.",
  alternates: { canonical: "/catalog" },
};

export default async function CatalogPage() {
  const products = await getCatalog();
  return (
    <>
      <header className="wrap pb-12 pt-16 sm:pb-16 sm:pt-24">
        <Reveal as="h1" className="display text-[clamp(2.8rem,6.4vw,5.6rem)] text-obsidian">
          The catalogue
        </Reveal>
        <Reveal as="p" delay={0.1} className="mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-stone">
          Every piece is listed by SKU and price. Save the ones you like, then request a private viewing or write to the
          concierge on WhatsApp.
        </Reveal>
      </header>
      <CatalogExplorer products={products} />
    </>
  );
}
