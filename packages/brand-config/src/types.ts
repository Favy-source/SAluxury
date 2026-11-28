export type CurrencyCode = "NGN" | "USD" | "GBP";

export type ThemePresetName = "monochrome-luxury" | "warm-editorial" | "noir-atelier";

export interface BrandPalette {
  /** Primary page canvas (e.g. crisp alabaster white) */
  canvas: string;
  /** Soft elevated surface for cards & filter bars */
  surface: string;
  /** Subtle luxury border hairline */
  border: string;
  /** Primary ink / high-contrast headings & buttons */
  ink: string;
  /** Secondary body text */
  muted: string;
  /** Signature luxury accent (used sparingly for highlights, sale tags, active state) */
  accent: string;
  /** Contrast ink rendered on top of accent or primary ink */
  onInk: string;
}

export interface BrandConfig {
  /** Unique store key (used to scope DB rows & replicate for future clients) */
  storeSlug: string;
  /** Display name shown across web, mobile, admin, and transactional copy */
  name: string;
  /** Short monogram/wordmark */
  shortName: string;
  /** Brand editorial tagline */
  tagline: string;
  /** Concise meta description for SEO */
  description: string;
  /** Contact & concierge details */
  contact: {
    email: string;
    whatsappNumber: string;
    city: string;
    country: string;
  };
  /** Mobile app bundle metadata (read by Expo app.config.ts) */
  mobile: {
    scheme: string;
    iosBundleIdentifier: string;
    androidPackage: string;
  };
  /** Currency & payment defaults */
  commerce: {
    defaultCurrency: CurrencyCode;
    supportedCurrencies: CurrencyCode[];
    freeShippingThresholdMinor: number; // in minor units (e.g., kobo for NGN)
    primaryPaymentProvider: "paystack" | "stripe";
    secondaryPaymentProvider?: "paystack" | "stripe";
  };
  /** Default storefront top-level pillars (overrideable live from Admin Studio) */
  defaultNavigation: Array<{
    label: string;
    slug: string;
  }>;
  /** Visual theme preset & palette */
  theme: {
    preset: ThemePresetName;
    palette: BrandPalette;
    fonts: {
      display: string;
      sans: string;
    };
  };
}
