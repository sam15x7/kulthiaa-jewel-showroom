import type { Booking, InventoryStatus, KarigarOrder, ProductImage } from "@/lib/types";

/** The shape the vault API returns for a piece (internal fields included). */
export interface AdminProduct {
  id: string;
  sku: string;
  slug: string;
  name: string;
  category: string;
  collection: string;
  collections?: string[];
  price: number;
  description?: string;
  images: ProductImage[];
  specs?: {
    goldPurity?: string;
    goldWeightG?: number;
    grossWeightG?: number;
    diamondCt?: number;
    breakup?: { gold?: number; diamond?: number; stone?: number; making?: number; subtotal?: number; gst?: number; gstRate?: number };
  };
  igiCertNo?: string;
  huid?: string;
  notes?: string;
  status: InventoryStatus;
  published: boolean;
  archived: boolean;
  certificate?: { key: string; mime: string; bytes: number; uploadedAt: string };
  hold?: { bookingId: string };
  updatedAt: string;
}

export interface Data {
  products: AdminProduct[];
  bookings: Booking[];
  orders: KarigarOrder[];
  reload: { products: () => Promise<void>; bookings: () => Promise<void>; orders: () => Promise<void> };
}
