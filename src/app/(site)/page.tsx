import { BridalBand } from "@/components/home/bridal-band";
import { CollectionsRow } from "@/components/home/collections-row";
import { Featured } from "@/components/home/featured";
import { Heritage } from "@/components/home/heritage";
import { Hero } from "@/components/home/hero";
import { ShowroomSection } from "@/components/home/showroom-section";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Heritage />
      <CollectionsRow />
      <Featured />
      <BridalBand />
      <ShowroomSection />
    </>
  );
}
