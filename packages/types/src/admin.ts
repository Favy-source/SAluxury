import { z } from "zod";
import { ProductStatusSchema } from "./catalog";
import { UserRoleSchema } from "./commerce";
import { StorefrontSectionTypeSchema } from "./storefront";

export const AuthUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  phone: z.string().nullable().optional(),
  role: UserRoleSchema,
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: AuthUserSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const AuthStatusSchema = z.object({
  hasOwner: z.boolean(),
  databaseConfigured: z.boolean(),
});
export type AuthStatus = z.infer<typeof AuthStatusSchema>;

export const LoginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const BootstrapOwnerInputSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
});
export type BootstrapOwnerInput = z.infer<typeof BootstrapOwnerInputSchema>;

export const UpsertCategoryInputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().url().nullable().optional().or(z.literal("")),
  sortOrder: z.number().int().default(0),
  isVisible: z.boolean().default(true),
});
export type UpsertCategoryInput = z.infer<typeof UpsertCategoryInputSchema>;

export const UpsertVariantInputSchema = z.object({
  sku: z.string().min(1),
  size: z.string().min(1),
  priceMinor: z.number().int().nonnegative(),
  compareAtMinor: z.number().int().nonnegative().nullable().optional(),
  stockQty: z.number().int().nonnegative().default(0),
});
export type UpsertVariantInput = z.infer<typeof UpsertVariantInputSchema>;

export const UpsertMediaInputSchema = z.object({
  url: z.string().min(1),
  altText: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type UpsertMediaInput = z.infer<typeof UpsertMediaInputSchema>;

export const UpsertColorwayInputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  hexCode: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a 6-digit hex color"),
  swatchImageUrl: z.string().url().nullable().optional().or(z.literal("")),
  sortOrder: z.number().int().default(0),
  media: z.array(UpsertMediaInputSchema).default([]),
  variants: z.array(UpsertVariantInputSchema).min(1, "Add at least one size variant"),
});
export type UpsertColorwayInput = z.infer<typeof UpsertColorwayInputSchema>;

export const UpsertProductInputSchema = z.object({
  title: z.string().min(2),
  slug: z.string().min(1).optional(),
  subtitle: z.string().nullable().optional(),
  description: z.string().min(1),
  fabricAndCare: z.string().nullable().optional(),
  fitAndSizing: z.string().nullable().optional(),
  status: ProductStatusSchema.default("DRAFT"),
  featured: z.boolean().default(false),
  categoryId: z.string().nullable().optional(),
  colorways: z.array(UpsertColorwayInputSchema).min(1, "Add at least one colorway"),
});
export type UpsertProductInput = z.infer<typeof UpsertProductInputSchema>;

export const UpdateStoreConfigInputSchema = z.object({
  brandName: z.string().min(1),
  tagline: z.string().min(1),
  logoUrl: z.string().nullable().optional(),
  announcementText: z.string().nullable().optional(),
  whatsappNumber: z.string().nullable().optional(),
  supportEmail: z.string().email().nullable().optional().or(z.literal("")),
  defaultCurrency: z.enum(["NGN", "USD", "GBP"]).default("NGN"),
  freeShippingThresholdMinor: z.number().int().nonnegative().default(15_000_000),
  accentHex: z.string().nullable().optional(),
});
export type UpdateStoreConfigInput = z.infer<typeof UpdateStoreConfigInputSchema>;

export const UpsertStorefrontSectionInputSchema = z.object({
  type: StorefrontSectionTypeSchema.default("HERO"),
  eyebrow: z.string().nullable().optional(),
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  ctaLabel: z.string().nullable().optional(),
  ctaHref: z.string().nullable().optional(),
  desktopImageUrl: z.string().nullable().optional(),
  mobileImageUrl: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});
export type UpsertStorefrontSectionInput = z.infer<typeof UpsertStorefrontSectionInputSchema>;

export const UpsertShippingZoneInputSchema = z.object({
  name: z.string().min(1),
  regionCode: z.string().min(1),
  feeMinor: z.number().int().nonnegative(),
  estimatedDays: z.string().min(1),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
export type UpsertShippingZoneInput = z.infer<typeof UpsertShippingZoneInputSchema>;

export const UploadMediaResponseSchema = z.object({
  url: z.string(),
  filename: z.string(),
  driver: z.enum(["local", "r2"]),
});
export type UploadMediaResponse = z.infer<typeof UploadMediaResponseSchema>;

export const AdminOverviewSchema = z.object({
  publishedProducts: z.number().int(),
  draftProducts: z.number().int(),
  archivedProducts: z.number().int(),
  categories: z.number().int(),
  shippingZones: z.number().int(),
  orders: z.number().int(),
  lowStockVariants: z.number().int(),
});
export type AdminOverview = z.infer<typeof AdminOverviewSchema>;
