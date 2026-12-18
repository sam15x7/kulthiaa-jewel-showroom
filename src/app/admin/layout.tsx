import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Showroom vault | Kulthiaa Jewel" },
  robots: { index: false, follow: false, nocache: true },
};

/** The vault has its own chrome and no smooth-scroll layer. It sits outside the storefront layout. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-ivory text-obsidian">{children}</div>;
}
