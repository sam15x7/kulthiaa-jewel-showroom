import type { MetadataRoute } from "next";

/** The concept preview must not be indexed: it carries a real business's name and photography. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
