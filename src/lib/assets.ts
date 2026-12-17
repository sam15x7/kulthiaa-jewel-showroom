import brand from "@/data/brand.json";
import hero from "@/data/hero.json";
import showroom from "@/data/showroom.json";

export interface ImageAsset {
  /** Short name for picking a specific banner, for example "couture". */
  id?: string;
  /** Local path under /public. Never a remote URL. */
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Where the file came from, for attribution: "kulthiaajewel.com" or "google-maps". */
  source?: string;
  credit?: string;
  /** CSS object-position, for example "50% 20%", to keep a face or piece in frame when cropping. */
  focal?: string;
}

interface Brand {
  logo: ImageAsset | null;
  logoLight: ImageAsset | null;
}

export const BRAND = brand as unknown as Brand;
export const HERO_IMAGES = hero as unknown as ImageAsset[];
export const SHOWROOM_IMAGES = showroom as unknown as ImageAsset[];

export const heroImage = (id: string): ImageAsset | undefined => HERO_IMAGES.find((i) => i.id === id);
