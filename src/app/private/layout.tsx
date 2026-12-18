import type { Metadata } from "next";

/** Private lookbooks are never indexed, cached or linked from anywhere. The X-Robots-Tag header is set in next.config.ts as well. */
export const metadata: Metadata = {
  title: { absolute: "Private lookbook | Kulthiaa Jewel" },
  robots: { index: false, follow: false, nocache: true, noarchive: true, nosnippet: true },
  referrer: "no-referrer",
};

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-ivory text-obsidian">{children}</div>;
}
