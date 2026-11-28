import type { BrandConfig, BrandPalette, ThemePresetName } from "./types";

export const THEME_PRESETS: Record<ThemePresetName, BrandPalette> = {
  /** Lululemon-inspired crisp editorial minimalism */
  "monochrome-luxury": {
    canvas: "#FFFFFF",
    surface: "#F6F5F3",
    border: "#E6E3DD",
    ink: "#111111",
    muted: "#66625C",
    accent: "#9E2A2B",
    onInk: "#FFFFFF",
  },
  /** Warm champagne & espresso atelier palette */
  "warm-editorial": {
    canvas: "#FAF8F5",
    surface: "#F1ECE4",
    border: "#DFD7CA",
    ink: "#1B1815",
    muted: "#6F675E",
    accent: "#8C6239",
    onInk: "#FAF8F5",
  },
  /** High-fashion dark runway palette */
  "noir-atelier": {
    canvas: "#0E0E0F",
    surface: "#18181B",
    border: "#2A2A2F",
    ink: "#F7F5F0",
    muted: "#A19D96",
    accent: "#C8A97E",
    onInk: "#0E0E0F",
  },
};

/**
 * ============================================================================
 * ACTIVE WHITE-LABEL BRAND CONFIGURATION
 * ============================================================================
 * To replicate this entire platform for another luxury boutique or clothing
 * brand, update this single file + mobile app icons + `.env` cloud keys.
 */
export const brandConfig: BrandConfig = {
  storeSlug: "sa-luxury",
  name: "SA Luxury",
  shortName: "SA LUXURY",
  tagline: "Elevated Apparel & Accessories — Crafted for Movement and Presence",
  description:
    "Discover SA Luxury: modern Nigerian luxury clothing and accessories designed with architectural silhouettes, refined fabrics, and effortless everyday versatility.",
  contact: {
    email: "concierge@saluxury.com",
    whatsappNumber: "+2348000000000",
    city: "Lagos",
    country: "Nigeria",
  },
  mobile: {
    scheme: "saluxury",
    iosBundleIdentifier: "com.saluxury.store",
    androidPackage: "com.saluxury.store",
  },
  commerce: {
    defaultCurrency: "NGN",
    supportedCurrencies: ["NGN", "USD", "GBP"],
    freeShippingThresholdMinor: 15_000_000, // ₦150,000 in kobo
    primaryPaymentProvider: "paystack",
    secondaryPaymentProvider: "stripe",
  },
  defaultNavigation: [
    { label: "Women", slug: "women" },
    { label: "Men", slug: "men" },
    { label: "Accessories", slug: "accessories" },
    { label: "New Arrivals", slug: "new-arrivals" },
    { label: "Collections", slug: "collections" },
  ],
  theme: {
    preset: "monochrome-luxury",
    palette: THEME_PRESETS["monochrome-luxury"],
    fonts: {
      display: "Cormorant Garamond, Georgia, serif",
      sans: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
    },
  },
};
