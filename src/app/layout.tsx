import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { ArchDefs } from "@/components/arch";
import { LatticeDefs } from "@/components/lattice";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Kulthiaa Jewel, Kolkata | Design concept",
    template: "%s | Kulthiaa Jewel concept",
  },
  description:
    "A design concept for Kulthiaa Jewel Pvt Ltd: private viewings at 3 Pretoria Street, Kolkata, and WhatsApp video consultations for clients abroad.",
  // This is a proposal built with a real business's name and photography. Keep it out of search results.
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#121212",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  preload("/fonts/plus-jakarta-sans-latin-wght-normal.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });
  preload("/fonts/cormorant-garamond-latin-wght-normal.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });

  return (
    <html lang="en-IN">
      <body className="min-h-dvh bg-ivory font-sans text-ink antialiased">
        <ArchDefs />
        <LatticeDefs />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
