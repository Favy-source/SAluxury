import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import {
  CheckoutInitializeInputSchema,
  CheckoutInitializeResponseSchema,
  OrderDetailSchema,
  ValidatePromoInputSchema,
  ValidatePromoResponseSchema,
} from "@saluxury/types";
import { getDb } from "../db";
import { requireAuth } from "../plugins/auth";
import { errorResponses } from "../utils/http";
import {
  initializePaystackPayment,
  initializeStripeCheckout,
  verifyPaystackTransaction,
  verifyPaystackWebhookSignature,
  verifyStripeSession,
} from "../services/payments";

function serializeOrder(order: {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  whatsappUpdates: boolean;
  shippingZoneName: string;
  shippingAddress: unknown;
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingFeeMinor: number;
  totalMinor: number;
  promoCodeUsed: string | null;
  paymentProvider: string;
  paymentReference: string | null;
  status:
    | "PENDING_PAYMENT"
    | "PAID"
    | "PROCESSING"
    | "DISPATCHED"
    | "DELIVERED"
    | "CANCELLED"
    | "REFUNDED";
  trackingNote: string | null;
  createdAt: Date;
  items: Array<{
    id: string;
    productTitle: string;
    colorwayName: string;
    size: string;
    sku: string;
    unitPriceMinor: number;
    quantity: number;
  }>;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    whatsappUpdates: order.whatsappUpdates,
    shippingZoneName: order.shippingZoneName,
    shippingAddress: (order.shippingAddress ?? {}) as Record<string, unknown>,
    currency: order.currency,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    shippingFeeMinor: order.shippingFeeMinor,
    totalMinor: order.totalMinor,
    promoCodeUsed: order.promoCodeUsed,
    paymentProvider: order.paymentProvider,
    paymentReference: order.paymentReference,
    status: order.status,
    trackingNote: order.trackingNote,
    createdAt: order.createdAt.toISOString(),
    items: order.items,
  };
}

async function markOrderPaidAtomically(orderId: string) {
  const db = getDb();
  if (!db) return null;

  return db.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!existing) return null;

    if (existing.status === "PENDING_PAYMENT") {
      for (const item of existing.items) {
        if (item.variantId) {
          await tx.variant.updateMany({
            where: { id: item.variantId, stockQty: { gte: item.quantity } },
            data: { stockQty: { decrement: item.quantity } },
          });
        }
      }

      if (existing.promoCodeUsed) {
        await tx.promoCode.updateMany({
          where: { storeSlug: existing.storeSlug, code: existing.promoCodeUsed },
          data: { usedCount: { increment: 1 } },
        });
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: "PAID" },
        include: { items: true },
      });
    }

    return existing;
  });
}

export async function registerCheckoutRoutes(app: FastifyInstance) {
  // 1. Validate Promo Code live against Supabase
  app.post(
    "/api/v1/checkout/validate-promo",
    {
      schema: {
        tags: ["Checkout"],
        body: ValidatePromoInputSchema,
        response: { 200: ValidatePromoResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = ValidatePromoInputSchema.parse(request.body);
      const code = body.code.trim().toUpperCase();

      const promo = await db.promoCode.findUnique({
        where: { storeSlug_code: { storeSlug: brandConfig.storeSlug, code } },
      });

      if (!promo || !promo.isActive) {
        return { valid: false, code, discountMinor: 0, message: "Invalid or inactive promo code." };
      }
      if (promo.expiresAt && promo.expiresAt < new Date()) {
        return { valid: false, code, discountMinor: 0, message: "This promo code has expired." };
      }
      if (promo.maxUses && promo.usedCount >= promo.maxUses) {
        return { valid: false, code, discountMinor: 0, message: "This promo code usage limit was reached." };
      }
      if (promo.minOrderMinor && body.subtotalMinor < promo.minOrderMinor) {
        return { valid: false, code, discountMinor: 0, message: "Order subtotal does not meet promo minimum." };
      }

      const discountMinor =
        promo.type === "PERCENTAGE"
          ? Math.round((body.subtotalMinor * promo.value) / 100)
          : Math.min(body.subtotalMinor, promo.value);

      return {
        valid: true,
        code: promo.code,
        discountMinor,
        message:
          promo.type === "PERCENTAGE"
            ? `${promo.value}% discount applied`
            : "Discount applied",
      };
    }
  );

  // 2. Initialize Server-Verified Checkout (Paystack NGN or Stripe USD/GBP)
  app.post(
    "/api/v1/checkout/initialize",
    {
      schema: {
        tags: ["Checkout"],
        body: CheckoutInitializeInputSchema,
        response: { 201: CheckoutInitializeResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = CheckoutInitializeInputSchema.parse(request.body);

      // Optional signed-in user association
      let userId: string | null = null;
      try {
        await request.jwtVerify();
        userId = request.user.sub;
      } catch {
        // Guest checkout is supported
      }

      // Fetch real variants from Supabase (never trust client-submitted prices)
      const variantIds = body.items.map((i) => i.variantId);
      const dbVariants = await db.variant.findMany({
        where: { id: { in: variantIds } },
        include: {
          colorway: { include: { product: true } },
        },
      });

      const variantMap = new Map(dbVariants.map((v) => [v.id, v]));
      let subtotalMinor = 0;

      const orderItemsData: Array<{
        variantId: string;
        productTitle: string;
        colorwayName: string;
        size: string;
        sku: string;
        unitPriceMinor: number;
        quantity: number;
      }> = [];

      for (const reqItem of body.items) {
        const v = variantMap.get(reqItem.variantId);
        if (!v || v.colorway.product.status !== "PUBLISHED") {
          return reply.status(400).send({ message: "One or more items are no longer available." });
        }
        if (v.stockQty < reqItem.quantity) {
          return reply.status(400).send({
            message: `Only ${v.stockQty} left for ${v.colorway.product.title} (${v.colorway.name}, ${v.size}).`,
          });
        }
        subtotalMinor += v.priceMinor * reqItem.quantity;
        orderItemsData.push({
          variantId: v.id,
          productTitle: v.colorway.product.title,
          colorwayName: v.colorway.name,
          size: v.size,
          sku: v.sku,
          unitPriceMinor: v.priceMinor,
          quantity: reqItem.quantity,
        });
      }

      // Fetch real shipping zone & store config
      const [zone, storeConfig] = await Promise.all([
        db.shippingZone.findUnique({ where: { id: body.shippingZoneId } }),
        db.storeConfig.findUnique({ where: { storeSlug: brandConfig.storeSlug } }),
      ]);

      if (!zone || !zone.isActive) {
        return reply.status(400).send({ message: "Selected delivery zone is unavailable." });
      }

      // Free shipping applies to domestic Lagos zones above threshold (not international DHL)
      const freeThreshold =
        storeConfig?.freeShippingThresholdMinor ?? brandConfig.commerce.freeShippingThresholdMinor;
      const isInternational = zone.regionCode.toUpperCase().includes("INTL");
      const shippingFeeMinor =
        !isInternational && subtotalMinor >= freeThreshold ? 0 : zone.feeMinor;

      // Validate optional promo code
      let discountMinor = 0;
      let promoCodeUsed: string | null = null;
      if (body.promoCode?.trim()) {
        const code = body.promoCode.trim().toUpperCase();
        const promo = await db.promoCode.findUnique({
          where: { storeSlug_code: { storeSlug: brandConfig.storeSlug, code } },
        });
        if (
          promo &&
          promo.isActive &&
          (!promo.expiresAt || promo.expiresAt > new Date()) &&
          (!promo.maxUses || promo.usedCount < promo.maxUses) &&
          (!promo.minOrderMinor || subtotalMinor >= promo.minOrderMinor)
        ) {
          discountMinor =
            promo.type === "PERCENTAGE"
              ? Math.round((subtotalMinor * promo.value) / 100)
              : Math.min(subtotalMinor, promo.value);
          promoCodeUsed = promo.code;
        }
      }

      const totalMinorNgn = Math.max(0, subtotalMinor - discountMinor + shippingFeeMinor);
      const orderNumber = `SAL-${Date.now().toString().slice(-5)}${crypto
        .randomBytes(1)
        .toString("hex")
        .toUpperCase()}`;
      const reference = `${orderNumber}-${crypto.randomBytes(4).toString("hex")}`;

      const defaultCallback =
        body.callbackUrl || `http://localhost:3000/order/${encodeURIComponent(orderNumber)}`;

      let paymentInit: { authorizationUrl: string; reference: string };
      let chargeCurrency = "NGN";
      let chargeAmountMinor = totalMinorNgn;

      try {
        if (body.paymentProvider === "stripe") {
          const targetCurrency = body.currency === "GBP" ? "GBP" : "USD";
          const rate =
            targetCurrency === "GBP"
              ? (storeConfig?.gbpExchangeRate ?? 2000)
              : (storeConfig?.usdExchangeRate ?? 1600);
          chargeCurrency = targetCurrency;
          chargeAmountMinor = Math.max(50, Math.round(totalMinorNgn / rate));

          paymentInit = await initializeStripeCheckout({
            email: body.customerEmail,
            currency: targetCurrency,
            amountMinor: chargeAmountMinor,
            orderNumber,
            successUrl: `${defaultCallback}?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `http://localhost:3000/checkout`,
          });
        } else {
          paymentInit = await initializePaystackPayment({
            email: body.customerEmail,
            amountMinorNgn: totalMinorNgn,
            reference,
            callbackUrl: `${defaultCallback}?provider=paystack&reference=${encodeURIComponent(reference)}`,
            metadata: { orderNumber, storeSlug: brandConfig.storeSlug },
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Payment initialization failed.";
        return reply.status(503).send({ message });
      }

      const order = await db.order.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          orderNumber,
          userId,
          customerEmail: body.customerEmail.trim().toLowerCase(),
          customerName: `${body.customerFirstName.trim()} ${body.customerLastName.trim()}`.trim(),
          customerPhone: body.customerPhone.trim(),
          whatsappUpdates: body.whatsappUpdates,
          shippingAddress: body.shippingAddress,
          shippingZoneName: zone.name,
          currency: chargeCurrency,
          subtotalMinor,
          discountMinor,
          shippingFeeMinor,
          totalMinor: totalMinorNgn,
          promoCodeUsed,
          paymentProvider: body.paymentProvider,
          paymentReference: paymentInit.reference,
          status: "PENDING_PAYMENT",
          items: {
            create: orderItemsData,
          },
        },
      });

      return reply.status(201).send({
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentProvider: body.paymentProvider,
        reference: paymentInit.reference,
        authorizationUrl: paymentInit.authorizationUrl,
        subtotalMinor,
        discountMinor,
        shippingFeeMinor,
        totalMinor: chargeAmountMinor,
        currency: chargeCurrency,
      });
    }
  );

  // 3. Verify Completed Payment & Deduct Stock Atomically
  app.post(
    "/api/v1/checkout/verify",
    {
      schema: {
        tags: ["Checkout"],
        body: z.object({
          reference: z.string().min(1),
          provider: z.enum(["paystack", "stripe"]),
        }),
        response: { 200: OrderDetailSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { reference, provider } = request.body as {
        reference: string;
        provider: "paystack" | "stripe";
      };

      const order = await db.order.findUnique({
        where: { paymentReference: reference },
        include: { items: true },
      });
      if (!order) return reply.status(404).send({ message: "Order reference not found." });

      if (order.status !== "PENDING_PAYMENT") {
        return serializeOrder(order);
      }

      const check =
        provider === "stripe"
          ? await verifyStripeSession(reference)
          : await verifyPaystackTransaction(reference);

      if (!check.paid) {
        return reply.status(400).send({ message: "Payment has not been confirmed yet." });
      }

      const updated = await markOrderPaidAtomically(order.id);
      if (!updated) return reply.status(404).send({ message: "Order not found." });
      return serializeOrder(updated);
    }
  );

  // 4. Paystack Webhook (Server-to-server guaranteed confirmation)
  app.post(
    "/api/v1/webhooks/paystack",
    {
      schema: { tags: ["Webhooks"] },
    },
    async (request, reply) => {
      const signature = String(request.headers["x-paystack-signature"] ?? "");
      const rawBody = JSON.stringify(request.body ?? {});
      if (!verifyPaystackWebhookSignature(rawBody, signature)) {
        return reply.status(401).send({ message: "Invalid webhook signature." });
      }

      const payload = request.body as {
        event?: string;
        data?: { reference?: string };
      };

      if (payload.event === "charge.success" && payload.data?.reference) {
        const db = getDb();
        if (db) {
          const order = await db.order.findUnique({
            where: { paymentReference: payload.data.reference },
          });
          if (order) {
            await markOrderPaidAtomically(order.id);
          }
        }
      }

      return { received: true };
    }
  );

  // 5. Public Order Tracking by Order Number
  app.get(
    "/api/v1/orders/:orderNumber",
    {
      schema: {
        tags: ["Orders"],
        params: z.object({ orderNumber: z.string() }),
        response: { 200: OrderDetailSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { orderNumber } = request.params as { orderNumber: string };
      const order = await db.order.findUnique({
        where: { orderNumber },
        include: { items: true },
      });
      if (!order) return reply.status(404).send({ message: "Order not found." });

      return serializeOrder(order);
    }
  );

  // 6. Authenticated Customer Order History
  app.get(
    "/api/v1/customer/orders",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Orders"],
        response: { 200: z.object({ items: z.array(OrderDetailSchema) }), ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const orders = await db.order.findMany({
        where: { storeSlug: brandConfig.storeSlug, userId: request.user.sub },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });

      return { items: orders.map(serializeOrder) };
    }
  );
}
