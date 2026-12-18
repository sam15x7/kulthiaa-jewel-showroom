"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Product } from "@/lib/types";

/**
 * The published catalogue, handed from the server layout to client islands (shortlist drawer, booking
 * drawer) so they can look pieces up by SKU without another request. It is the same cached data the pages use.
 */
const Ctx = createContext<Product[]>([]);

export function CatalogProvider({ products, children }: { products: Product[]; children: ReactNode }) {
  return <Ctx.Provider value={products}>{children}</Ctx.Provider>;
}

export function useCatalog(): Product[] {
  return useContext(Ctx);
}

export function useCatalogMap(): Map<string, Product> {
  const list = useCatalog();
  return useMemo(() => new Map(list.map((p) => [p.sku, p])), [list]);
}
