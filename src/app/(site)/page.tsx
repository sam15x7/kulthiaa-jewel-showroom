import { BridalBand } from "@/components/home/bridal-band";
import { CollectionsRow } from "@/components/home/collections-row";
import { Featured } from "@/components/home/featured";
import { Heritage } from "@/components/home/heritage";
import { Hero } from "@/components/home/hero";
import { ShowroomSection } from "@/components/home/showroom-section";
import { Opening } from "@/components/motion/opening";
import { getCatalog, getCovers } from "@/server/catalog";

export default async function HomePage() {
  const [products, covers] = await Promise.all([getCatalog(), getCovers()]);
  return (
    <>
      <Opening />
      <Hero />
      <Heritage />
      <CollectionsRow products={products} covers={covers} />
      <Featured products={products} />
      <BridalBand products={products} />
      <ShowroomSection />
    </>
  );
}
