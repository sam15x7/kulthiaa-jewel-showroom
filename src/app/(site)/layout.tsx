import { BookingProvider } from "@/components/booking/booking-provider";
import { ConceptBar } from "@/components/site/concept-bar";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <BookingProvider>
      <ConceptBar />
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </BookingProvider>
  );
}
