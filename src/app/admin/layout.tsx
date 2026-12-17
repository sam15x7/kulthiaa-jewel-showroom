import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Showroom portal",
  description: "Demo portal for stock, bridal orders and private viewings. Sample data only.",
};

/** The portal has its own chrome, so it sits outside the storefront layout. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
