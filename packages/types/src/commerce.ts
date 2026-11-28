import { z } from "zod";

export const UserRoleSchema = z.enum(["OWNER", "STAFF", "CUSTOMER"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const OrderStatusSchema = z.enum([
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const ShippingZoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  regionCode: z.string(),
  feeMinor: z.number().int().nonnegative(),
  estimatedDays: z.string(),
  isActive: z.boolean().default(true),
});
export type ShippingZone = z.infer<typeof ShippingZoneSchema>;

export const CartItemSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  productTitle: z.string(),
  productSlug: z.string(),
  colorwayName: z.string(),
  colorwayHex: z.string(),
  size: z.string(),
  imageUrl: z.string().url().nullable().optional(),
  unitPriceMinor: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
});
export type CartItem = z.infer<typeof CartItemSchema>;
