import type { Metadata } from "next";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import { PRODUCTS } from "@/lib/products";

export const metadata: Metadata = {
  title: "The catalogue",
  description: "Diamond, gold, polki and kundan jewellery from Kulthiaa Jewel, Kolkata, listed by SKU and price in rupees.",
};

export default function CatalogPage() {
  return (
    <>
      <header className="wrap pb-12 pt-14 sm:pb-16 sm:pt-20">
        <h1 className="display text-[clamp(2.8rem,6.4vw,5.6rem)] text-obsidian">The catalogue</h1>
        <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-stone">
          Every piece is listed by SKU and price. Save the ones you like, then book a private viewing or ask about them on
          WhatsApp.
        </p>
      </header>
      <CatalogExplorer products={PRODUCTS} />
    </>
  );
}
