import { BookingProvider } from "@/components/booking/booking-provider";
import { CatalogProvider } from "@/components/catalog/catalog-context";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { ConceptBar } from "@/components/site/concept-bar";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { getCatalog } from "@/server/catalog";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const products = await getCatalog();
  return (
    <CatalogProvider products={products}>
      <BookingProvider>
        <SmoothScroll />
        <ConceptBar />
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </BookingProvider>
    </CatalogProvider>
  );
}
