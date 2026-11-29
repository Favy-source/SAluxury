import { z } from "zod";
import { ProductStatusSchema } from "./catalog";
import { OrderStatusSchema, UserRoleSchema } from "./commerce";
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
  email: z.string().min(3),
  password: z.string().min(6),
  audience: z.enum(["customer", "admin"]).optional(),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

const PhoneSchema = z
  .string()
  .trim()
  .regex(/^[+0-9()\-\s]{7,20}$/, "Enter a valid phone number (digits only, no @)")
  .optional()
  .or(z.literal(""));

export const RegisterCustomerInputSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: PhoneSchema,
  password: z.string().min(8),
});
export type RegisterCustomerInput = z.infer<typeof RegisterCustomerInputSchema>;

export const StaffInviteInputSchema = z.object({
  email: z.string().email(),
  role: z.enum(["OWNER", "STAFF"]).default("STAFF"),
});
export type StaffInviteInput = z.infer<typeof StaffInviteInputSchema>;

export const StaffInvitationSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  token: z.string().optional(),
  expiresAt: z.string(),
  acceptedAt: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type StaffInvitation = z.infer<typeof StaffInvitationSchema>;

export const AcceptInviteInputSchema = z.object({
  token: z.string().min(16),
  fullName: z.string().min(2),
  password: z.string().min(8),
});
export type AcceptInviteInput = z.infer<typeof AcceptInviteInputSchema>;

export const ForgotPasswordInputSchema = z.object({
  email: z.string().email(),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;

export const ResetPasswordInputSchema = z.object({
  email: z.string().email(),
  token: z.string().min(16),
  newPassword: z.string().min(8),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;

export const BootstrapOwnerInputSchema = z.object({
  setupToken: z.string().min(24, "Setup token must be at least 24 characters"),
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  phone: PhoneSchema,
});
export type BootstrapOwnerInput = z.infer<typeof BootstrapOwnerInputSchema>;

export const UpsertCategoryInputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
  isVisible: z.boolean().default(true),
});
export type UpsertCategoryInput = z.infer<typeof UpsertCategoryInputSchema>;

export const UpsertCollectionInputSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
  isVisible: z.boolean().default(true),
});
export type UpsertCollectionInput = z.infer<typeof UpsertCollectionInputSchema>;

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
  swatchImageUrl: z.string().nullable().optional(),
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
  fabricType: z.string().nullable().optional(),
  fabricAndCare: z.string().nullable().optional(),
  fitAndSizing: z.string().nullable().optional(),
  badge: z.string().nullable().optional(),
  metaDescription: z.string().nullable().optional(),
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
  usdExchangeRate: z.number().positive().default(1600),
  gbpExchangeRate: z.number().positive().default(2000),
  usdEnabled: z.boolean().default(true),
  gbpEnabled: z.boolean().default(true),
  freeShippingThresholdMinor: z.number().int().nonnegative().default(15_000_000),
  themePreset: z.string().default("monochrome-luxury"),
  accentHex: z.string().nullable().optional(),
});
export type UpdateStoreConfigInput = z.infer<typeof UpdateStoreConfigInputSchema>;

const SafeInternalHrefSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || (v.startsWith("/") && !v.startsWith("//")),
    "Button links must be internal store paths starting with '/'"
  )
  .nullable()
  .optional();

export const UpsertStorefrontSectionInputSchema = z.object({
  type: StorefrontSectionTypeSchema.default("HERO"),
  eyebrow: z.string().nullable().optional(),
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  ctaLabel: z.string().nullable().optional(),
  ctaHref: SafeInternalHrefSchema,
  secondaryCtaLabel: z.string().nullable().optional(),
  secondaryCtaHref: SafeInternalHrefSchema,
  textTheme: z.string().default("light"),
  desktopImageUrl: z.string().nullable().optional(),
  mobileImageUrl: z.string().nullable().optional(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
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

export const PromoCodeSchema = z.object({
  id: z.string(),
  code: z.string(),
  type: z.enum(["PERCENTAGE", "FIXED_MINOR"]),
  value: z.number().int().positive(),
  minOrderMinor: z.number().int().nonnegative().nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  usedCount: z.number().int().nonnegative(),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean(),
});
export type PromoCode = z.infer<typeof PromoCodeSchema>;

export const UpsertPromoCodeInputSchema = z
  .object({
    code: z.string().min(2).max(40),
    type: z.enum(["PERCENTAGE", "FIXED_MINOR"]),
    value: z.number().int().positive(),
    minOrderMinor: z.number().int().nonnegative().nullable().optional(),
    maxUses: z.number().int().positive().nullable().optional(),
    expiresAt: z.string().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.type !== "PERCENTAGE" || data.value <= 100, {
    message: "Percentage discount cannot exceed 100%",
    path: ["value"],
  });
export type UpsertPromoCodeInput = z.infer<typeof UpsertPromoCodeInputSchema>;

export const UploadMediaResponseSchema = z.object({
  url: z.string(),
  filename: z.string(),
  driver: z.enum(["local", "r2", "supabase"]),
});
export type UploadMediaResponse = z.infer<typeof UploadMediaResponseSchema>;

export const AdminOrderSummarySchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  customerName: z.string(),
  customerEmail: z.string(),
  shippingZoneName: z.string(),
  status: OrderStatusSchema,
  totalMinor: z.number().int(),
  currency: z.string(),
  createdAt: z.string(),
});
export type AdminOrderSummary = z.infer<typeof AdminOrderSummarySchema>;

export const LowStockItemSchema = z.object({
  variantId: z.string(),
  productId: z.string(),
  productTitle: z.string(),
  colorwayName: z.string(),
  colorwayHex: z.string(),
  imageUrl: z.string().nullable().optional(),
  size: z.string(),
  stockQty: z.number().int(),
});
export type LowStockItem = z.infer<typeof LowStockItemSchema>;

export const AdminOverviewSchema = z.object({
  revenueMinor: z.number().int(),
  ordersCount: z.number().int(),
  averageOrderMinor: z.number().int(),
  toFulfilCount: z.number().int(),
  publishedProducts: z.number().int(),
  draftProducts: z.number().int(),
  archivedProducts: z.number().int(),
  categories: z.number().int(),
  shippingZones: z.number().int(),
  lowStockVariants: z.number().int(),
  recentOrders: z.array(AdminOrderSummarySchema),
  lowStockItems: z.array(LowStockItemSchema),
});
export type AdminOverview = z.infer<typeof AdminOverviewSchema>;
