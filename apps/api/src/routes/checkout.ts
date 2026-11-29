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
import { env } from "../env";
import { requireAuth, tryOptionalAuth } from "../plugins/auth";
import { errorResponses } from "../utils/http";
import { signOrderTrackingToken, verifyOrderTrackingToken, writeAuditLog } from "../utils/security";
import {
  initializePaystackPayment,
  initializeStripeCheckout,
  verifyPaystackTransaction,
  verifyPaystackWebhookSignature,
  verifyStripeSession,
  verifyStripeWebhookSignature,
} from "../services/payments";
import {
  sendLatePaymentOwnerAlertEmail,
  sendOrderConfirmationEmail,
  sendOrderPaymentReviewEmail,
} from "../services/email";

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
  stockShortage: boolean;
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
    stockShortage: order.stockShortage,
    trackingNote: order.trackingNote,
    createdAt: order.createdAt.toISOString(),
    items: order.items,
  };
}

/**
 * Atomically reserves 1 promo usage slot at checkout initialization so concurrent
 * checkouts can never over-redeem a capped (`maxUses`) promo code.
 */
export async function reservePromoSlot(
  storeSlug: string,
  code: string,
  subtotalMinor: number
): Promise<{
  reserved: boolean;
  discountMinor: number;
  promoCode: string | null;
}> {
  const db = getDb();
  if (!db) return { reserved: false, discountMinor: 0, promoCode: null };

  const normalized = code.trim().toUpperCase();
  const promo = await db.promoCode.findUnique({
    where: { storeSlug_code: { storeSlug, code: normalized } },
  });

  if (
    !promo ||
    !promo.isActive ||
    (promo.expiresAt && promo.expiresAt <= new Date()) ||
    (promo.minOrderMinor && subtotalMinor < promo.minOrderMinor)
  ) {
    return { reserved: false, discountMinor: 0, promoCode: null };
  }

  const affected = await db.$executeRaw`
    UPDATE "PromoCode"
    SET "usedCount" = "usedCount" + 1
    WHERE "storeSlug" = ${storeSlug}
      AND "code" = ${promo.code}
      AND "isActive" = true
      AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
      AND ("maxUses" IS NULL OR "usedCount" < "maxUses")
  `;

  if (affected !== 1) {
    return { reserved: false, discountMinor: 0, promoCode: null };
  }

  const discountMinor =
    promo.type === "PERCENTAGE"
      ? Math.min(subtotalMinor, Math.round((subtotalMinor * promo.value) / 100))
      : Math.min(subtotalMinor, promo.value);

  return { reserved: true, discountMinor, promoCode: promo.code };
}

/**
 * Releases a previously reserved promo slot when checkout initialization fails
 * or an unpaid order is cancelled.
 */
export async function releasePromoSlot(storeSlug: string, code: string) {
  const db = getDb();
  if (!db || !code) return;
  try {
    await db.$executeRaw`
      UPDATE "PromoCode"
      SET "usedCount" = GREATEST(0, "usedCount" - 1)
      WHERE "storeSlug" = ${storeSlug}
        AND "code" = ${code}
    `;
  } catch (err) {
    console.error("[Checkout] Failed to release promo slot:", err);
  }
}

export async function resolveOwnerAlertRecipients(storeSlug: string): Promise<string[]> {
  const db = getDb();
  if (!db) return [brandConfig.contact.email];
  try {
    const [owners, config] = await Promise.all([
      db.user?.findMany
        ? db.user.findMany({
            where: { storeSlug, role: "OWNER", isActive: true },
            select: { email: true },
          })
        : Promise.resolve([]),
      db.storeConfig?.findUnique
        ? db.storeConfig.findUnique({
            where: { storeSlug },
            select: { supportEmail: true },
          })
        : Promise.resolve(null),
    ]);
    const recipients = new Set<string>();
    for (const o of owners) {
      if (o.email) recipients.add(o.email.trim().toLowerCase());
    }
    if (config?.supportEmail) {
      recipients.add(config.supportEmail.trim().toLowerCase());
    }
    if (recipients.size === 0) {
      recipients.add(brandConfig.contact.email);
    }
    return Array.from(recipients);
  } catch {
    return [brandConfig.contact.email];
  }
}

export type ProviderPaymentVerifier = (order: {
  paymentProvider: string;
  paymentReference: string;
  currency: string;
  totalMinor: number;
  chargedAmountMinor: number | null;
}) => Promise<boolean | null>;

async function defaultVerifyOrderAtProvider(order: {
  paymentProvider: string;
  paymentReference: string;
  currency: string;
  totalMinor: number;
  chargedAmountMinor: number | null;
}): Promise<boolean | null> {
  if (order.paymentProvider === "stripe") {
    if (!env.stripeSecretKey) return null;
    const expected = order.chargedAmountMinor;
    if (expected === null || expected < 50) return false;
    const check = await verifyStripeSession(order.paymentReference);
    return Boolean(
      check.paid &&
        check.currency === order.currency.toUpperCase() &&
        check.amountMinor >= expected
    );
  }
  if (order.paymentProvider === "paystack") {
    if (!env.paystackSecretKey) return null;
    const expected = order.chargedAmountMinor ?? order.totalMinor;
    const check = await verifyPaystackTransaction(order.paymentReference);
    return Boolean(check.paid && check.currency === "NGN" && check.amountMinor >= expected);
  }
  return null;
}

/**
 * Reconciles and expires abandoned `PENDING_PAYMENT` orders older than `staleMinutes`
 * (default 180 min = 3 hrs, longer than Stripe's 2-hour session expiry).
 * Before cancelling any stale order, it queries Paystack/Stripe to confirm the order was not
 * paid (protecting customers who closed their browser tab or if a webhook was misconfigured).
 * If the provider confirms payment, the order is promoted to PAID instead of cancelled.
 */
export async function expireStalePendingOrders(
  staleMinutes = 180,
  verifyAtProvider: ProviderPaymentVerifier = defaultVerifyOrderAtProvider
): Promise<{
  expiredCount: number;
  releasedPromos: number;
  reconciledPaidCount: number;
}> {
  const db = getDb();
  if (!db) return { expiredCount: 0, releasedPromos: 0, reconciledPaidCount: 0 };

  const cutoff = new Date(Date.now() - staleMinutes * 60 * 1000);
  const staleOrders = await db.order.findMany({
    where: {
      storeSlug: brandConfig.storeSlug,
      status: "PENDING_PAYMENT",
      createdAt: { lt: cutoff },
    },
    select: {
      id: true,
      storeSlug: true,
      promoCodeUsed: true,
      paymentProvider: true,
      paymentReference: true,
      currency: true,
      totalMinor: true,
      chargedAmountMinor: true,
    },
    orderBy: { updatedAt: "asc" },
    take: 100,
  });

  let expiredCount = 0;
  let releasedPromos = 0;
  let reconciledPaidCount = 0;
  const now = new Date();

  for (const ord of staleOrders) {
    if (ord.paymentReference) {
      try {
        const providerPaid = await verifyAtProvider({
          paymentProvider: ord.paymentProvider,
          paymentReference: ord.paymentReference,
          currency: ord.currency,
          totalMinor: ord.totalMinor,
          chargedAmountMinor: ord.chargedAmountMinor,
        });
        if (providerPaid === true) {
          await markOrderPaidAtomically(ord.id);
          reconciledPaidCount += 1;
          continue;
        }
      } catch (err) {
        // Network/provider error: do NOT cancel an order whose payment status we couldn't verify,
        // and rotate it to the back of the queue so it never starves other stale orders.
        console.warn(`[Checkout] Skipping expiry for order ${ord.id}; provider check failed:`, err);
        await db.order
          .updateMany({ where: { id: ord.id, status: "PENDING_PAYMENT" }, data: { updatedAt: new Date() } })
          .catch(() => undefined);
        continue;
      }
    }

    const res = await db.order.updateMany({
      where: { id: ord.id, status: "PENDING_PAYMENT" },
      data: {
        status: "CANCELLED",
        autoExpiredAt: now,
        trackingNote: "Automatically cancelled after payment timeout.",
      },
    });
    if (res.count === 1) {
      expiredCount += 1;
      if (ord.promoCodeUsed) {
        await releasePromoSlot(ord.storeSlug, ord.promoCodeUsed);
        releasedPromos += 1;
      }
    }
  }

  return { expiredCount, releasedPromos, reconciledPaidCount };
}

/**
 * Validates any client-supplied callbackUrl against an explicit allow-list
 * (configured webAppUrl origin, corsOrigins, or mobile deep-link scheme `saluxury:`),
 * eliminating open redirects after payment and fixing hardcoded localhost fallbacks.
 */
export function resolveSafeCallbackUrl(
  rawCallbackUrl: string | undefined,
  orderNumber: string
): string | null {
  const defaultUrl = `${env.webAppUrl}/order/${encodeURIComponent(orderNumber)}`;
  if (!rawCallbackUrl) return defaultUrl;

  try {
    const parsed = new URL(rawCallbackUrl);
    if (parsed.protocol === "saluxury:") {
      return parsed.toString();
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const allowedOrigins = new Set<string>();
    try {
      allowedOrigins.add(new URL(env.webAppUrl).origin);
    } catch {
      // ignore invalid configured URL
    }
    for (const origin of env.corsOrigins) {
      try {
        allowedOrigins.add(new URL(origin).origin);
      } catch {
        // ignore invalid origin
      }
    }

    if (!allowedOrigins.has(parsed.origin)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function markOrderPaidAtomically(orderId: string) {
  const db = getDb();
  if (!db) return null;

  const txResult = await db.$transaction(async (tx) => {
    const paidAt = new Date();

    // First try claiming normal PENDING_PAYMENT -> PAID atomically.
    const claimedPending = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING_PAYMENT" },
      data: { status: "PAID", paidAt },
    });

    // If not pending, recover ANY cancelled order that was never paid (`paidAt: null`) —
    // covering BOTH timeout-expired orders AND manually cancelled unpaid orders whose
    // open Paystack/Stripe payment link was completed afterward.
    // Previously paid-then-cancelled orders have `paidAt !== null` and are never resurrected.
    let recoveredLatePayment: "timeout" | "manual_cancel" | null = null;
    if (claimedPending.count !== 1) {
      const preCheck = await tx.order.findUnique({
        where: { id: orderId },
        select: { status: true, paidAt: true, autoExpiredAt: true },
      });
      if (preCheck && preCheck.status === "CANCELLED" && preCheck.paidAt === null) {
        const claimedCancelledUnpaid = await tx.order.updateMany({
          where: { id: orderId, status: "CANCELLED", paidAt: null },
          data: { status: "PAID", paidAt },
        });
        if (claimedCancelledUnpaid.count === 1) {
          recoveredLatePayment = preCheck.autoExpiredAt ? "timeout" : "manual_cancel";
        }
      }
    }

    const existing = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!existing) return null;

    if (claimedPending.count !== 1 && !recoveredLatePayment) {
      return {
        order: existing,
        didTransition: false as const,
        shortageDetected: false,
        recoveredLatePayment: null,
      };
    }

    let shortageDetected = false;
    for (const item of existing.items) {
      if (item.variantId) {
        const decremented = await tx.variant.updateMany({
          where: { id: item.variantId, stockQty: { gte: item.quantity } },
          data: { stockQty: { decrement: item.quantity } },
        });
        if (decremented.count === 1) {
          await tx.orderItem.update({
            where: { id: item.id },
            data: { stockDeducted: true },
          });
        } else {
          shortageDetected = true;
          console.error(
            `[Checkout] Stock shortage on paid order ${existing.orderNumber} for variant ${item.variantId} (qty ${item.quantity})`
          );
        }
      }
    }

    // Both timeout-expired and manually-cancelled unpaid orders released their promo slot; re-record usage
    if (recoveredLatePayment && existing.promoCodeUsed) {
      await tx.$executeRaw`
        UPDATE "PromoCode"
        SET "usedCount" = "usedCount" + 1
        WHERE "storeSlug" = ${existing.storeSlug}
          AND "code" = ${existing.promoCodeUsed}
      `;
    }

    let finalNote = existing.trackingNote;
    if (recoveredLatePayment === "manual_cancel") {
      finalNote = shortageDetected
        ? "[LATE PAYMENT AFTER MANUAL CANCEL + STOCK SHORTAGE — OWNER REVIEW/REFUND REQUIRED]"
        : "[LATE PAYMENT AFTER MANUAL CANCEL — OWNER REVIEW/REFUND REQUIRED]";
    } else if (recoveredLatePayment === "timeout") {
      finalNote = shortageDetected
        ? "[LATE PAYMENT AFTER TIMEOUT + STOCK SHORTAGE — OWNER REVIEW/REFUND REQUIRED]"
        : "[LATE PAYMENT AFTER TIMEOUT — RECOVERED TO PAID]";
    } else if (shortageDetected) {
      finalNote = existing.trackingNote
        ? `${existing.trackingNote} [STOCK SHORTAGE — OWNER REVIEW REQUIRED]`
        : "[STOCK SHORTAGE — OWNER REVIEW REQUIRED]";
    }

    const paidOrder =
      shortageDetected || recoveredLatePayment
        ? await tx.order.update({
            where: { id: orderId },
            data: {
              stockShortage: shortageDetected,
              trackingNote: finalNote,
            },
            include: { items: true },
          })
        : existing;

    return {
      order: paidOrder,
      didTransition: true as const,
      shortageDetected,
      recoveredLatePayment,
    };
  }, { timeout: 15000 });

  if (!txResult) return null;

  // Dispatch emails and audit logs ONLY after the database transaction has committed
  // so a rolled-back or timed-out transaction never sends duplicate/false confirmations.
  if (txResult.didTransition) {
    const { order: paidOrder, shortageDetected, recoveredLatePayment } = txResult;

    if (recoveredLatePayment) {
      void writeAuditLog({
        actorId: "system",
        actorEmail: "system@saluxury.internal",
        actorRole: "OWNER",
        action: "LATE_PAYMENT_RECOVERED",
        targetType: "Order",
        targetId: paidOrder.id,
        metadata: {
          orderNumber: paidOrder.orderNumber,
          customerEmail: paidOrder.customerEmail,
          totalMinor: paidOrder.totalMinor,
          reason: recoveredLatePayment,
          stockShortage: shortageDetected,
        },
      });
      void resolveOwnerAlertRecipients(paidOrder.storeSlug).then((recipients) =>
        sendLatePaymentOwnerAlertEmail({
          recipients,
          orderNumber: paidOrder.orderNumber,
          customerEmail: paidOrder.customerEmail,
          totalMinor: paidOrder.totalMinor,
          stockShortage: shortageDetected,
          reason: recoveredLatePayment,
        })
      );
    }

    if (shortageDetected || recoveredLatePayment === "manual_cancel") {
      // Do not send a misleading "Order Confirmed" email when stock is short or the owner had cancelled
      void sendOrderPaymentReviewEmail({
        email: paidOrder.customerEmail,
        customerName: paidOrder.customerName,
        orderNumber: paidOrder.orderNumber,
        totalMinor: paidOrder.totalMinor,
      });
    } else {
      void sendOrderConfirmationEmail({
        email: paidOrder.customerEmail,
        customerName: paidOrder.customerName,
        orderNumber: paidOrder.orderNumber,
        totalMinor: paidOrder.totalMinor,
        shippingZoneName: paidOrder.shippingZoneName,
        items: paidOrder.items.map((i) => ({
          productTitle: i.productTitle,
          colorwayName: i.colorwayName,
          size: i.size,
          quantity: i.quantity,
        })),
      });
    }
  }

  return txResult.order;
}

export async function registerCheckoutRoutes(app: FastifyInstance) {
  // 1. Validate Promo Code live against Supabase
  app.post(
    "/api/v1/checkout/validate-promo",
    {
      config: {
        rateLimit: { max: 20, timeWindow: "15 minutes" },
      },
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
        return {
          valid: false,
          code,
          discountMinor: 0,
          message: "This promo code usage limit was reached.",
        };
      }
      if (promo.minOrderMinor && body.subtotalMinor < promo.minOrderMinor) {
        return {
          valid: false,
          code,
          discountMinor: 0,
          message: "Order subtotal does not meet promo minimum.",
        };
      }

      const discountMinor =
        promo.type === "PERCENTAGE"
          ? Math.min(body.subtotalMinor, Math.round((body.subtotalMinor * promo.value) / 100))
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
      config: {
        rateLimit: { max: 15, timeWindow: "15 minutes" },
      },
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

      // Optional signed-in customer association (strictly verified against DB tokenVersion)
      const session = await tryOptionalAuth(request, "customer");
      const userId = session?.sub ?? null;

      // Aggregate duplicate variantIds in the cart so a single item listed twice
      // cannot bypass stockQty checks.
      const aggregatedQuantities = new Map<string, number>();
      for (const reqItem of body.items) {
        aggregatedQuantities.set(
          reqItem.variantId,
          (aggregatedQuantities.get(reqItem.variantId) ?? 0) + reqItem.quantity
        );
      }

      const variantIds = Array.from(aggregatedQuantities.keys());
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

      for (const [variantId, quantity] of aggregatedQuantities.entries()) {
        const v = variantMap.get(variantId);
        if (
          !v ||
          v.colorway.product.storeSlug !== brandConfig.storeSlug ||
          v.colorway.product.status !== "PUBLISHED"
        ) {
          return reply.status(400).send({ message: "One or more items are no longer available." });
        }
        if (v.stockQty < quantity) {
          return reply.status(400).send({
            message: `Only ${v.stockQty} left for ${v.colorway.product.title} (${v.colorway.name}, ${v.size}).`,
          });
        }
        subtotalMinor += v.priceMinor * quantity;
        orderItemsData.push({
          variantId: v.id,
          productTitle: v.colorway.product.title,
          colorwayName: v.colorway.name,
          size: v.size,
          sku: v.sku,
          unitPriceMinor: v.priceMinor,
          quantity,
        });
      }

      const [zone, storeConfig] = await Promise.all([
        db.shippingZone.findFirst({
          where: { id: body.shippingZoneId, storeSlug: brandConfig.storeSlug },
        }),
        db.storeConfig.findUnique({ where: { storeSlug: brandConfig.storeSlug } }),
      ]);

      if (!zone || !zone.isActive) {
        return reply.status(400).send({ message: "Selected delivery zone is unavailable." });
      }

      const freeThreshold =
        storeConfig?.freeShippingThresholdMinor ?? brandConfig.commerce.freeShippingThresholdMinor;
      const isInternational = zone.regionCode.toUpperCase().includes("INTL");
      const shippingFeeMinor =
        !isInternational && subtotalMinor >= freeThreshold ? 0 : zone.feeMinor;

      const orderNumber = `SAL-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
      const reference = `${orderNumber}-${crypto.randomBytes(6).toString("hex")}`;
      const normalizedEmail = body.customerEmail.trim().toLowerCase();
      const trackingToken = signOrderTrackingToken(orderNumber, normalizedEmail);

      const safeCallbackBase = resolveSafeCallbackUrl(body.callbackUrl, orderNumber);
      if (!safeCallbackBase) {
        return reply.status(400).send({
          message: "Invalid callbackUrl. Redirect destination is not allow-listed.",
        });
      }

      // Atomically reserve promo slot BEFORE calling payment gateway so concurrent
      // checkouts can never over-redeem a capped (`maxUses`) promo code.
      let discountMinor = 0;
      let promoCodeUsed: string | null = null;
      if (body.promoCode?.trim()) {
        const promoReservation = await reservePromoSlot(
          brandConfig.storeSlug,
          body.promoCode,
          subtotalMinor
        );
        if (promoReservation.reserved) {
          discountMinor = promoReservation.discountMinor;
          promoCodeUsed = promoReservation.promoCode;
        }
      }

      const totalMinorNgn = Math.max(0, subtotalMinor - discountMinor + shippingFeeMinor);
      const separator = safeCallbackBase.includes("?") ? "&" : "?";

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

          // Do not pass trackingToken in payment gateway redirect URLs (prevents dashboard/log leaks);
          // the return page verifies via session_id directly.
          paymentInit = await initializeStripeCheckout({
            email: normalizedEmail,
            currency: targetCurrency,
            amountMinor: chargeAmountMinor,
            orderNumber,
            successUrl: `${safeCallbackBase}${separator}provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${env.webAppUrl}/checkout`,
          });
        } else {
          paymentInit = await initializePaystackPayment({
            email: normalizedEmail,
            amountMinorNgn: totalMinorNgn,
            reference,
            callbackUrl: `${safeCallbackBase}${separator}provider=paystack&reference=${encodeURIComponent(reference)}`,
            metadata: { orderNumber, storeSlug: brandConfig.storeSlug },
          });
        }
      } catch (err) {
        if (promoCodeUsed) {
          await releasePromoSlot(brandConfig.storeSlug, promoCodeUsed);
        }
        const message = err instanceof Error ? err.message : "Payment initialization failed.";
        return reply.status(503).send({ message });
      }

      try {
        const order = await db.order.create({
          data: {
            storeSlug: brandConfig.storeSlug,
            orderNumber,
            userId,
            customerEmail: normalizedEmail,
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
            chargedAmountMinor: chargeAmountMinor,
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
          trackingToken,
          paymentProvider: body.paymentProvider,
          reference: paymentInit.reference,
          authorizationUrl: paymentInit.authorizationUrl,
          subtotalMinor,
          discountMinor,
          shippingFeeMinor,
          totalMinor: chargeAmountMinor,
          currency: chargeCurrency,
        });
      } catch (err) {
        if (promoCodeUsed) {
          await releasePromoSlot(brandConfig.storeSlug, promoCodeUsed);
        }
        throw err;
      }
    }
  );

  // 3. Verify Completed Payment & Deduct Stock Atomically
  app.post(
    "/api/v1/checkout/verify",
    {
      config: {
        rateLimit: { max: 20, timeWindow: "15 minutes" },
      },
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
      if (!order || order.storeSlug !== brandConfig.storeSlug) {
        return reply.status(404).send({ message: "Order reference not found." });
      }

      if (order.paymentProvider !== provider) {
        return reply.status(400).send({ message: "Payment provider mismatch for this order." });
      }

      const isCancelledWhileUnpaid = order.status === "CANCELLED" && order.paidAt === null;
      if (order.status !== "PENDING_PAYMENT" && !isCancelledWhileUnpaid) {
        // Limit replay of old payment redirect URLs from browser history:
        // once already verified, only return full PII within 10 minutes of immutable `paidAt`
        // (never `updatedAt`, so admin edits cannot reopen the window) or to the authenticated owner/staff.
        const referenceTime = order.paidAt?.getTime() ?? 0;
        const withinGraceWindow = referenceTime > 0 && Date.now() - referenceTime <= 10 * 60 * 1000;
        if (!withinGraceWindow) {
          const session = await tryOptionalAuth(request);
          const isStaff =
            session?.aud === "admin" && (session.role === "OWNER" || session.role === "STAFF");
          const isOrderOwner = Boolean(session && order.userId && session.sub === order.userId);
          if (!isStaff && !isOrderOwner) {
            return reply.status(401).send({
              message:
                "This payment has already been confirmed. Please verify your email on the order tracking page to view details.",
            });
          }
        }
        return serializeOrder(order);
      }

      if (provider === "stripe") {
        const expectedAmount = order.chargedAmountMinor;
        if (expectedAmount === null || expectedAmount < 50) {
          return reply.status(400).send({ message: "Order charge amount is missing." });
        }
        const check = await verifyStripeSession(reference);
        if (
          !check.paid ||
          check.currency !== order.currency.toUpperCase() ||
          check.amountMinor < expectedAmount
        ) {
          return reply.status(400).send({ message: "Payment has not been confirmed yet." });
        }
      } else {
        const expectedAmount = order.chargedAmountMinor ?? order.totalMinor;
        const check = await verifyPaystackTransaction(reference);
        if (!check.paid || check.currency !== "NGN" || check.amountMinor < expectedAmount) {
          return reply.status(400).send({ message: "Payment has not been confirmed yet." });
        }
      }

      const updated = await markOrderPaidAtomically(order.id);
      if (!updated) return reply.status(404).send({ message: "Order not found." });
      return serializeOrder(updated);
    }
  );

  // 4. Paystack Webhook (Server-to-server guaranteed confirmation using exact raw body bytes)
  app.post(
    "/api/v1/webhooks/paystack",
    {
      schema: { tags: ["Webhooks"] },
    },
    async (request, reply) => {
      const signature = String(request.headers["x-paystack-signature"] ?? "");
      const rawBody = request.rawBody ?? "";
      if (!verifyPaystackWebhookSignature(rawBody, signature)) {
        return reply.status(401).send({ message: "Invalid webhook signature." });
      }

      const payload = request.body as {
        event?: string;
        data?: { reference?: string; amount?: number; currency?: string };
      };

      if (payload.event === "charge.success" && payload.data?.reference) {
        const db = getDb();
        if (db) {
          const order = await db.order.findUnique({
            where: { paymentReference: payload.data.reference },
          });
          const expectedAmount = order ? (order.chargedAmountMinor ?? order.totalMinor) : 0;
          if (
            order &&
            order.storeSlug === brandConfig.storeSlug &&
            order.paymentProvider === "paystack" &&
            (payload.data.currency ?? "NGN").toUpperCase() === "NGN" &&
            (payload.data.amount ?? 0) >= expectedAmount
          ) {
            await markOrderPaidAtomically(order.id);
          }
        }
      }

      return { received: true };
    }
  );

  // 4b. Stripe Webhook (Server-to-server guaranteed confirmation for USD/GBP checkout sessions)
  app.post(
    "/api/v1/webhooks/stripe",
    {
      schema: { tags: ["Webhooks"] },
    },
    async (request, reply) => {
      const signature = String(request.headers["stripe-signature"] ?? "");
      const rawBody = request.rawBody ?? "";
      if (!verifyStripeWebhookSignature(rawBody, signature)) {
        return reply.status(401).send({ message: "Invalid webhook signature." });
      }

      const payload = request.body as {
        type?: string;
        data?: {
          object?: {
            id?: string;
            payment_status?: string;
            amount_total?: number;
            currency?: string;
          };
        };
      };

      const sessionObj = payload.data?.object;
      if (
        (payload.type === "checkout.session.completed" ||
          payload.type === "checkout.session.async_payment_succeeded") &&
        sessionObj?.id &&
        sessionObj.payment_status === "paid"
      ) {
        const db = getDb();
        if (db) {
          const order = await db.order.findUnique({
            where: { paymentReference: sessionObj.id },
          });
          const expectedAmount = order?.chargedAmountMinor ?? null;
          if (
            order &&
            order.storeSlug === brandConfig.storeSlug &&
            order.paymentProvider === "stripe" &&
            expectedAmount !== null &&
            expectedAmount >= 50 &&
            (sessionObj.currency ?? "").toUpperCase() === order.currency.toUpperCase() &&
            (sessionObj.amount_total ?? 0) >= expectedAmount
          ) {
            await markOrderPaidAtomically(order.id);
          }
        }
      }

      return { received: true };
    }
  );

  // 5. Protected Order Tracking
  // Access requires: staff session, matching order.userId (NEVER unverified registration email),
  // a valid time-bounded HMAC tracking token (via X-Order-Token header), or matching X-Order-Email.
  app.get(
    "/api/v1/orders/:orderNumber",
    {
      config: {
        rateLimit: { max: 20, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Orders"],
        params: z.object({ orderNumber: z.string() }),
        querystring: z.object({
          email: z.string().email().optional(),
          t: z.string().optional(),
        }),
        response: { 200: OrderDetailSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { orderNumber } = request.params as { orderNumber: string };
      const query = request.query as { email?: string; t?: string };
      const headerToken =
        typeof request.headers["x-order-token"] === "string"
          ? request.headers["x-order-token"]
          : undefined;
      const headerEmail =
        typeof request.headers["x-order-email"] === "string"
          ? request.headers["x-order-email"]
          : undefined;

      const trackingToken = headerToken || query.t;
      const providedEmail = headerEmail || query.email;

      const order = await db.order.findUnique({
        where: { orderNumber },
        include: { items: true },
      });
      if (!order || order.storeSlug !== brandConfig.storeSlug) {
        return reply.status(404).send({ message: "Order not found or verification failed." });
      }

      const session = await tryOptionalAuth(request);
      const isStaff =
        session?.aud === "admin" && (session.role === "OWNER" || session.role === "STAFF");
      // Strictly match authenticated userId — NEVER match unverified session.email against guest orders
      const isOrderOwner = Boolean(session && order.userId && session.sub === order.userId);
      const hasValidTrackingToken = Boolean(
        trackingToken &&
          verifyOrderTrackingToken(trackingToken, order.orderNumber, order.customerEmail)
      );
      const hasMatchingEmail = Boolean(
        providedEmail && providedEmail.trim().toLowerCase() === order.customerEmail.toLowerCase()
      );

      if (!isStaff && !isOrderOwner && !hasValidTrackingToken && !hasMatchingEmail) {
        if (!providedEmail && !trackingToken) {
          return reply.status(401).send({
            message: "Please verify the email address used for this order to view details.",
          });
        }
        return reply.status(404).send({ message: "Order not found or verification failed." });
      }

      return serializeOrder(order);
    }
  );

  // 6. Authenticated Customer Order History (strictly bound to userId — never exposes guest orders by email)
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
        where: {
          storeSlug: brandConfig.storeSlug,
          userId: request.user.sub,
        },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });

      return { items: orders.map(serializeOrder) };
    }
  );
}
