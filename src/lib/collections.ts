import type { CollectionSlug } from "./types";

export interface CollectionMeta {
  slug: CollectionSlug;
  /** Full name as the house uses it. */
  name: string;
  /** Short name for chips and tight spaces. */
  short: string;
  /** One line on the craft, shown under the collection name. */
  craft: string;
  /** A paragraph for the collection page. */
  blurb: string;
}

export const COLLECTIONS: CollectionMeta[] = [
  {
    slug: "diamond",
    name: "Diamond",
    short: "Diamond",
    craft: "Cut and polished diamonds, set for the evening.",
    blurb:
      "Diamond jewellery chosen for engagements, anniversaries and the pieces that mark a milestone. Each is listed by SKU, so you can ask us about it by number and see it in person or on a video call.",
  },
  {
    slug: "ishwaraa-gold",
    name: "Ishwaraa Gold Collection",
    short: "Ishwaraa Gold",
    craft: "Gold made for ceremony and for every day after.",
    blurb:
      "The Ishwaraa Gold Collection brings together gold pieces for weddings, festivals and gifting. Ask for hallmark and weight details against any piece you like.",
  },
  {
    slug: "taraash-polki",
    name: "Taraash Polki",
    short: "Taraash Polki",
    craft: "Uncut diamonds, set by hand in the jadau tradition.",
    blurb:
      "Polki are uncut, unfaceted diamonds, and jadau is the old art of setting them in gold. Taraash is the house's collection for polki and jadau work.",
  },
  {
    slug: "kundan",
    name: "Kundan",
    short: "Kundan",
    craft: "Gemstones set in pure gold foil.",
    blurb:
      "Kundan is a court craft: stones held in gold foil rather than claws, giving the flat, glowing look that suits a wedding trousseau.",
  },
  {
    slug: "signature-bridal",
    name: "Signature Bridal",
    short: "Signature",
    craft: "Statement sets, made to be worn together.",
    blurb:
      "Signature pieces are the house's statement work: necklaces and sets designed to carry a bridal look. Many can also be made to order with our karigars, from the first sketch to the final trial.",
  },
];

export const COLLECTION_BY_SLUG = new Map(COLLECTIONS.map((c) => [c.slug, c]));

export function collectionName(slug: CollectionSlug): string {
  return COLLECTION_BY_SLUG.get(slug)?.name ?? slug;
}
