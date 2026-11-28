import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import { brandConfig } from "@saluxury/brand-config";
import { Providers } from "@/components/providers";
import "./globals.css";

const displayFont = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: true,
});

const sansFont = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: `${brandConfig.name} — ${brandConfig.tagline}`,
  description: brandConfig.description,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const palette = brandConfig.theme.palette;
  const themeVars = {
    "--brand-canvas": palette.canvas,
    "--brand-surface": palette.surface,
    "--brand-border": palette.border,
    "--brand-ink": palette.ink,
    "--brand-muted": palette.muted,
    "--brand-accent": palette.accent,
    "--brand-on-ink": palette.onInk,
  } as CSSProperties;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${displayFont.variable} ${sansFont.variable}`}
      style={themeVars}
    >
      <body
        suppressHydrationWarning
        className="font-sans bg-brand-canvas text-brand-ink selection:bg-brand-ink selection:text-brand-onInk"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
