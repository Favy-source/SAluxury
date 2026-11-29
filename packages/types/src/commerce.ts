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
  imageUrl: z.string().nullable().optional(),
  unitPriceMinor: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
});
export type CartItem = z.infer<typeof CartItemSchema>;

export const ValidatePromoInputSchema = z.object({
  code: z.string().min(2),
  subtotalMinor: z.number().int().nonnegative(),
});
export type ValidatePromoInput = z.infer<typeof ValidatePromoInputSchema>;

export const ValidatePromoResponseSchema = z.object({
  valid: z.boolean(),
  code: z.string(),
  discountMinor: z.number().int().nonnegative(),
  message: z.string(),
});
export type ValidatePromoResponse = z.infer<typeof ValidatePromoResponseSchema>;

export const CheckoutInitializeInputSchema = z.object({
  customerEmail: z.string().email(),
  customerFirstName: z.string().min(1),
  customerLastName: z.string().min(1),
  customerPhone: z.string().min(6),
  whatsappUpdates: z.boolean().default(true),
  shippingAddress: z.object({
    street: z.string().min(3),
    city: z.string().min(2),
    state: z.string().min(2),
    country: z.string().default("Nigeria"),
    landmark: z.string().optional(),
  }),
  shippingZoneId: z.string().min(1),
  promoCode: z.string().optional(),
  paymentProvider: z.enum(["paystack", "stripe"]).default("paystack"),
  currency: z.enum(["NGN", "USD", "GBP"]).default("NGN"),
  callbackUrl: z.string().url().optional(),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(50),
});
export type CheckoutInitializeInput = z.infer<typeof CheckoutInitializeInputSchema>;

export const CheckoutInitializeResponseSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  trackingToken: z.string().optional(),
  paymentProvider: z.enum(["paystack", "stripe"]),
  reference: z.string(),
  authorizationUrl: z.string().url(),
  subtotalMinor: z.number().int().nonnegative(),
  discountMinor: z.number().int().nonnegative(),
  shippingFeeMinor: z.number().int().nonnegative(),
  totalMinor: z.number().int().nonnegative(),
  currency: z.string(),
});
export type CheckoutInitializeResponse = z.infer<typeof CheckoutInitializeResponseSchema>;

export const OrderDetailSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  customerName: z.string(),
  customerEmail: z.string(),
  customerPhone: z.string(),
  whatsappUpdates: z.boolean(),
  shippingZoneName: z.string(),
  shippingAddress: z.record(z.unknown()),
  currency: z.string(),
  subtotalMinor: z.number().int(),
  discountMinor: z.number().int(),
  shippingFeeMinor: z.number().int(),
  totalMinor: z.number().int(),
  promoCodeUsed: z.string().nullable().optional(),
  paymentProvider: z.string(),
  paymentReference: z.string().nullable().optional(),
  status: OrderStatusSchema,
  stockShortage: z.boolean().optional(),
  trackingNote: z.string().nullable().optional(),
  createdAt: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      productTitle: z.string(),
      colorwayName: z.string(),
      size: z.string(),
      sku: z.string(),
      unitPriceMinor: z.number().int(),
      quantity: z.number().int(),
    })
  ),
});
export type OrderDetail = z.infer<typeof OrderDetailSchema>;
