import Image from "next/image";
import { BRAND } from "@/lib/assets";
import { cn } from "@/lib/format";

interface LogoProps {
  /** "light" is for dark backgrounds. */
  tone?: "dark" | "light";
  className?: string;
  preload?: boolean;
}

/** The real Kulthiaa Jewel logo as imported from kulthiaajewel.com. Falls back to a plain wordmark if none is imported. */
export function Logo({ tone = "dark", className, preload }: LogoProps) {
  const asset = tone === "light" ? (BRAND.logoLight ?? BRAND.logo) : BRAND.logo;

  if (!asset) {
    return (
      <span
        className={cn(
          "font-serif text-[1.55rem] font-medium leading-none tracking-[0.04em]",
          tone === "light" ? "text-ivory" : "text-obsidian",
          className,
        )}
      >
        Kulthiaa Jewel
      </span>
    );
  }

  const invert = tone === "light" && !BRAND.logoLight;
  return (
    <Image
      src={asset.src}
      alt="Kulthiaa Jewel"
      width={asset.width}
      height={asset.height}
      unoptimized={asset.src.endsWith(".svg")}
      preload={preload}
      sizes="240px"
      className={cn("h-auto w-auto select-none", invert && "brightness-0 invert", className)}
    />
  );
}
