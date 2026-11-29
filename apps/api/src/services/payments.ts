import crypto from "node:crypto";
import { env } from "../env";
import { safeEqual } from "../utils/security";

export interface PaymentInitResult {
  authorizationUrl: string;
  reference: string;
}

export async function initializePaystackPayment(params: {
  email: string;
  amountMinorNgn: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<PaymentInitResult> {
  if (!env.paystackSecretKey) {
    throw new Error(
      "Paystack is not configured yet. Add PAYSTACK_SECRET_KEY to .env to accept live/test NGN payments."
    );
  }

  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.paystackSecretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountMinorNgn,
      currency: "NGN",
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
  });

  const json = (await res.json()) as {
    status: boolean;
    message?: string;
    data?: { authorization_url: string; reference: string };
  };

  if (!res.ok || !json.status || !json.data?.authorization_url) {
    throw new Error(json.message || "Paystack initialization failed.");
  }

  return {
    authorizationUrl: json.data.authorization_url,
    reference: json.data.reference,
  };
}

export async function verifyPaystackTransaction(reference: string): Promise<{
  paid: boolean;
  amountMinor: number;
  currency: string;
}> {
  if (!env.paystackSecretKey) {
    throw new Error("PAYSTACK_SECRET_KEY is not configured in .env.");
  }

  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${env.paystackSecretKey}`,
      },
    }
  );

  const json = (await res.json()) as {
    status: boolean;
    data?: { status: string; amount: number; currency?: string };
  };

  return {
    paid: Boolean(res.ok && json.status && json.data?.status === "success"),
    amountMinor: json.data?.amount ?? 0,
    currency: (json.data?.currency ?? "NGN").toUpperCase(),
  };
}

export function verifyPaystackWebhookSignature(rawBody: string, signature: string): boolean {
  if (!env.paystackSecretKey || !signature || !rawBody) return false;
  const computed = crypto
    .createHmac("sha512", env.paystackSecretKey)
    .update(rawBody, "utf8")
    .digest("hex");
  return safeEqual(computed, signature.trim().toLowerCase());
}

export async function initializeStripeCheckout(params: {
  email: string;
  currency: "USD" | "GBP";
  amountMinor: number;
  orderNumber: string;
  successUrl: string;
  cancelUrl: string;
  expiresInSeconds?: number;
}): Promise<PaymentInitResult> {
  if (!env.stripeSecretKey) {
    throw new Error(
      "Stripe is not configured yet. Add STRIPE_SECRET_KEY to .env to accept international USD/GBP cards."
    );
  }

  // Cap Stripe Checkout session expiry (default 2 hours; strictly less than our 3-hour auto-cancel timeout)
  const ttl = Math.min(24 * 60 * 60, Math.max(30 * 60, params.expiresInSeconds ?? 2 * 60 * 60));
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;

  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("expires_at", String(expiresAt));
  form.set("customer_email", params.email);
  form.set("success_url", params.successUrl);
  form.set("cancel_url", params.cancelUrl);
  form.set("client_reference_id", params.orderNumber);
  form.set("line_items[0][price_data][currency]", params.currency.toLowerCase());
  form.set("line_items[0][price_data][unit_amount]", String(params.amountMinor));
  form.set("line_items[0][price_data][product_data][name]", `Order ${params.orderNumber}`);
  form.set("line_items[0][quantity]", "1");

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const json = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || !json.id || !json.url) {
    throw new Error(json.error?.message || "Stripe checkout initialization failed.");
  }

  return {
    authorizationUrl: json.url,
    reference: json.id,
  };
}

export async function verifyStripeSession(sessionId: string): Promise<{
  paid: boolean;
  amountMinor: number;
  currency: string;
}> {
  if (!env.stripeSecretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured in .env.");
  }

  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: { Authorization: `Bearer ${env.stripeSecretKey}` },
    }
  );
  const json = (await res.json()) as {
    payment_status?: string;
    amount_total?: number;
    currency?: string;
  };
  return {
    paid: Boolean(res.ok && json.payment_status === "paid"),
    amountMinor: json.amount_total ?? 0,
    currency: (json.currency ?? "USD").toUpperCase(),
  };
}

/**
 * Verifies a Stripe `Stripe-Signature` header (`t=<unix>,v1=<hmac-sha256>`) against the exact raw body,
 * rejecting missing secrets, invalid signatures, and timestamps older than 5 minutes (replay protection).
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  secretOverride?: string,
  nowUnixSec = Math.floor(Date.now() / 1000)
): boolean {
  const secret = (secretOverride ?? env.stripeWebhookSecret).trim();
  if (!secret || !signatureHeader || !rawBody) return false;

  let timestampStr = "";
  const v1Signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [k, v] = part.split("=", 2);
    if (!k || !v) continue;
    const key = k.trim();
    const val = v.trim();
    if (key === "t") timestampStr = val;
    if (key === "v1") v1Signatures.push(val.toLowerCase());
  }

  if (!timestampStr || v1Signatures.length === 0) return false;
  const timestamp = Number.parseInt(timestampStr, 10);
  if (!Number.isFinite(timestamp) || Math.abs(nowUnixSec - timestamp) > 300) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestampStr}.${rawBody}`, "utf8")
    .digest("hex");

  return v1Signatures.some((sig) => safeEqual(expected, sig));
}
