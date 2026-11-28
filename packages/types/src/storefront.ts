import { z } from "zod";

export const StorefrontSectionTypeSchema = z.enum([
  "HERO",
  "CATEGORY_GRID",
  "EDITORIAL_SPLIT",
  "FEATURED_PRODUCTS",
  "LOOKBOOK_STRIP",
]);
export type StorefrontSectionType = z.infer<typeof StorefrontSectionTypeSchema>;

export const StorefrontSectionSchema = z.object({
  id: z.string(),
  type: StorefrontSectionTypeSchema,
  eyebrow: z.string().nullable().optional(),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  ctaLabel: z.string().nullable().optional(),
  ctaHref: z.string().nullable().optional(),
  desktopImageUrl: z.string().url().nullable().optional(),
  mobileImageUrl: z.string().url().nullable().optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});
export type StorefrontSection = z.infer<typeof StorefrontSectionSchema>;

export const StoreConfigSchema = z.object({
  storeSlug: z.string(),
  brandName: z.string(),
  tagline: z.string(),
  logoUrl: z.string().url().nullable().optional(),
  announcementText: z.string().nullable().optional(),
  whatsappNumber: z.string().nullable().optional(),
  supportEmail: z.string().email().nullable().optional(),
  defaultCurrency: z.enum(["NGN", "USD", "GBP"]).default("NGN"),
  freeShippingThresholdMinor: z.number().int().nonnegative().default(15_000_000),
  accentHex: z.string().nullable().optional(),
  sections: z.array(StorefrontSectionSchema).default([]),
});
export type StoreConfig = z.infer<typeof StoreConfigSchema>;

export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.string(),
  storeSlug: z.string(),
  brandName: z.string(),
  database: z.enum(["connected", "unconfigured", "error"]),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
