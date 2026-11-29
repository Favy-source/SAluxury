import crypto from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { brandConfig } from "@saluxury/brand-config";
import { buildServer } from "./server";
import { setDbForTests } from "./db";
import { parseTrustProxyHops, validateJwtSecret } from "./env";
import {
  escapeHtml,
  generateSecureToken,
  getRegistrableSite,
  hashToken,
  normalizePhone,
  redactUrlForLogs,
  safeEqual,
  signOrderTrackingToken,
  verifyOrderTrackingToken,
} from "./utils/security";
import {
  expireStalePendingOrders,
  markOrderPaidAtomically,
  reservePromoSlot,
  resolveOwnerAlertRecipients,
  resolveSafeCallbackUrl,
} from "./routes/checkout";
import {
  verifyPaystackWebhookSignature,
  verifyStripeWebhookSignature,
} from "./services/payments";
import { ADMIN_COOKIE_NAME, CUSTOMER_COOKIE_NAME } from "./plugins/auth";

test("GET / returns API service index with security and rate-limit headers", async () => {
  const app = await buildServer();
  try {
    const res = await app.inject({ method: "GET", url: "/" });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.docs, "/docs");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.ok(res.headers["x-ratelimit-limit"], "Expected x-ratelimit-limit header");
  } finally {
    await app.close();
  }
});

test("GET /docs/json exposes complete OpenAPI spec with core commerce routes", async () => {
  const app = await buildServer();
  try {
    const res = await app.inject({ method: "GET", url: "/docs/json" });
    assert.equal(res.statusCode, 200);
    const spec = res.json() as { paths: Record<string, unknown> };
    const paths = Object.keys(spec.paths);
    assert.ok(paths.length >= 40, `Expected >= 40 routes, got ${paths.length}`);
    for (const required of [
      "/health",
      "/api/v1/auth/login",
      "/api/v1/auth/logout",
      "/api/v1/auth/register",
      "/api/v1/auth/accept-invite",
      "/api/v1/auth/forgot-password",
      "/api/v1/auth/reset-password",
      "/api/v1/catalog/products",
      "/api/v1/checkout/initialize",
      "/api/v1/webhooks/paystack",
      "/api/v1/webhooks/stripe",
      "/api/v1/admin/overview",
      "/api/v1/admin/products",
      "/api/v1/admin/orders/expire-stale",
      "/api/v1/admin/staff",
      "/api/v1/admin/staff/invite",
      "/api/v1/admin/audit-logs",
    ]) {
      assert.ok(paths.includes(required), `Missing OpenAPI route: ${required}`);
    }
  } finally {
    await app.close();
  }
});

test("Admin and Owner routes enforce JWT/RBAC authentication (401 without token)", async () => {
  const app = await buildServer();
  try {
    for (const url of [
      "/api/v1/admin/overview",
      "/api/v1/admin/products",
      "/api/v1/admin/orders",
      "/api/v1/admin/staff",
      "/api/v1/admin/audit-logs",
    ]) {
      const res = await app.inject({ method: "GET", url });
      assert.equal(res.statusCode, 401, `Expected 401 for ${url}`);
    }
  } finally {
    await app.close();
  }
});

test("POST /api/v1/auth/login rejects malformed payloads with 400", async () => {
  const app = await buildServer();
  try {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "a", password: "12" },
    });
    assert.equal(res.statusCode, 400);
  } finally {
    await app.close();
  }
});

test("Security: validateJwtSecret, parseTrustProxyHops & normalizePhone", () => {
  assert.throws(() => validateJwtSecret(undefined), /JWT_SECRET/);
  assert.throws(() => validateJwtSecret(""), /JWT_SECRET/);
  assert.throws(() => validateJwtSecret("too-short-secret"), /JWT_SECRET/);
  assert.throws(() => validateJwtSecret("saluxury-dev-jwt-secret-change-in-prod"), /JWT_SECRET/);
  const strong = "a".repeat(64);
  assert.equal(validateJwtSecret(strong), strong);

  assert.equal(parseTrustProxyHops(undefined, true), 1);
  assert.equal(parseTrustProxyHops(undefined, false), 0);
  assert.equal(parseTrustProxyHops("2", true), 2);
  assert.throws(() => parseTrustProxyHops("-1", true));

  // Nigerian & E.164 phone normalization collapses equivalent representations
  assert.equal(normalizePhone("08012345678"), "+2348012345678");
  assert.equal(normalizePhone("+234 801-234-5678"), "+2348012345678");
  assert.equal(normalizePhone("2348012345678"), "+2348012345678");
  assert.equal(normalizePhone("  "), null);

  // Public-suffix-aware site comparison treats shared hosting subdomains as distinct sites
  assert.notEqual(
    getRegistrableSite("https://api-a.onrender.com"),
    getRegistrableSite("https://api-b.onrender.com")
  );
  assert.notEqual(
    getRegistrableSite("https://saluxury-api.onrender.com"),
    getRegistrableSite("https://saluxury.vercel.app")
  );
  assert.equal(
    getRegistrableSite("https://api.saluxury.com"),
    getRegistrableSite("https://admin.saluxury.com")
  );
});

test("Security: production trustProxyHops=1 ignores spoofed leftmost X-Forwarded-For values and triggers 429", async () => {
  // Explicitly exercises the production hop=1 TrustProxyFunction (not hops=0)
  const app = await buildServer({ trustProxyHops: 1 });
  try {
    let status6 = 0;
    for (let i = 1; i <= 6; i++) {
      // Attacker prepends different fake leftmost IPs while Render appends the real rightmost client IP (198.51.100.42)
      const spoofedChain =
        i % 2 === 0
          ? `1.1.1.${i}, 6.6.6.${i}, 198.51.100.42`
          : `203.0.113.${i}, 198.51.100.42`;
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/forgot-password",
        headers: { "x-forwarded-for": spoofedChain },
        payload: { email: "concierge@saluxury.com" },
      });
      if (i === 6) status6 = res.statusCode;
    }
    assert.equal(status6, 429, "Expected 429 Too Many Requests for rightmost real IP under hops=1");
  } finally {
    await app.close();
  }
});

test("Security: 128-bit tokens, SHA-256 hashing, expiring domain-separated tracking tokens & URL log redaction", () => {
  const t1 = generateSecureToken(16);
  const t2 = generateSecureToken(16);
  assert.equal(t1.length, 32);
  assert.notEqual(t1, t2);
  const h1 = hashToken(t1);
  assert.equal(h1.length, 64);
  assert.equal(safeEqual(h1, hashToken(t1)), true);
  assert.equal(safeEqual("short", "much-longer-string"), false);

  const validToken = signOrderTrackingToken("SAL-A1B2C3D4E5", "client@example.com", 3600);
  assert.equal(verifyOrderTrackingToken(validToken, "SAL-A1B2C3D4E5", "client@example.com"), true);
  assert.equal(verifyOrderTrackingToken(validToken, "SAL-A1B2C3D4E5", "other@example.com"), false);
  const expiredToken = signOrderTrackingToken("SAL-A1B2C3D4E5", "client@example.com", -10);
  assert.equal(verifyOrderTrackingToken(expiredToken, "SAL-A1B2C3D4E5", "client@example.com"), false);

  const redacted = redactUrlForLogs(
    "/api/v1/orders/SAL-123?t=secret-token&email=victim@gmail.com&reference=ref123"
  );
  assert.equal(redacted.includes("secret-token"), false);
  assert.equal(redacted.includes("victim@gmail.com"), false);
  assert.equal(redacted.includes("ref123"), false);
});

test("Security: reset-password, 24-char SETUP_TOKEN, phone validation, cart cap & callback allow-list", async () => {
  assert.equal(resolveSafeCallbackUrl("https://evil.example/phish", "SAL-1234567890"), null);
  assert.equal(resolveSafeCallbackUrl("javascript:alert(1)", "SAL-1234567890"), null);
  assert.equal(
    resolveSafeCallbackUrl("saluxury://order/SAL-1234567890", "SAL-1234567890"),
    "saluxury://order/SAL-1234567890"
  );
  assert.equal(escapeHtml(`<a href="x">Hi</a>`).includes("<a"), false);

  const app = await buildServer();
  try {
    const resetRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/reset-password",
      payload: { token: "ABCDEF", newPassword: "NewStrongPassword123!" },
    });
    assert.equal(resetRes.statusCode, 400);

    const weakSetupRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/bootstrap-owner",
      payload: {
        setupToken: "12345678",
        fullName: "Owner",
        email: "owner@saluxury.com",
        password: "Password123!",
      },
    });
    assert.equal(weakSetupRes.statusCode, 400);

    const badPhoneRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        firstName: "Bad",
        lastName: "Actor",
        email: "actor@example.com",
        phone: "concierge@saluxury.com",
        password: "Password123!",
      },
    });
    assert.equal(badPhoneRes.statusCode, 400);

    const hugeCartRes = await app.inject({
      method: "POST",
      url: "/api/v1/checkout/initialize",
      payload: {
        customerEmail: "shopper@example.com",
        customerFirstName: "Ada",
        customerLastName: "Okafor",
        customerPhone: "+2348012345678",
        shippingAddress: { street: "12 Adeola Odeku", city: "Lagos", state: "Lagos" },
        shippingZoneId: "zone-1",
        items: Array.from({ length: 51 }, (_, i) => ({ variantId: `v-${i}`, quantity: 1 })),
      },
    });
    assert.equal(hugeCartRes.statusCode, 400);
  } finally {
    await app.close();
  }
});

test("Security: Paystack & Stripe webhooks reject invalid/expired signatures with 401 instead of 500", async () => {
  assert.equal(verifyPaystackWebhookSignature('{"event":"charge.success"}', "short"), false);

  const stripeSecret = "whsec_test_secret_for_signature_verification";
  const rawPayload = '{"type":"checkout.session.completed","data":{"object":{"id":"cs_123"}}}';
  const now = 1_750_000_000;
  const validSig = crypto
    .createHmac("sha256", stripeSecret)
    .update(`${now}.${rawPayload}`, "utf8")
    .digest("hex");
  assert.equal(
    verifyStripeWebhookSignature(rawPayload, `t=${now},v1=${validSig}`, stripeSecret, now),
    true
  );
  // Tampered payload rejected
  assert.equal(
    verifyStripeWebhookSignature(`${rawPayload} `, `t=${now},v1=${validSig}`, stripeSecret, now),
    false
  );
  // Replay timestamp > 5 min old rejected
  assert.equal(
    verifyStripeWebhookSignature(rawPayload, `t=${now},v1=${validSig}`, stripeSecret, now + 400),
    false
  );
  assert.equal(verifyStripeWebhookSignature(rawPayload, "malformed", stripeSecret, now), false);

  const app = await buildServer();
  try {
    const paystackRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/paystack",
      headers: {
        "content-type": "application/json",
        "x-paystack-signature": "short-bad-sig",
      },
      payload: JSON.stringify({ event: "charge.success", data: { reference: "fake" } }),
    });
    assert.equal(paystackRes.statusCode, 401);

    const stripeRes = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/stripe",
      headers: {
        "content-type": "application/json",
        "stripe-signature": "t=123,v1=bad",
      },
      payload: rawPayload,
    });
    assert.equal(stripeRes.statusCode, 401);
  } finally {
    await app.close();
  }
});

// =============================================================================
// MOCK-DB ROUTE TESTS (Exercise real Fastify routes & auth middleware with
// in-memory Prisma doubles — no live DB required in CI)
// =============================================================================

test("Mock-DB route test: token revocation invalidates prior JWTs on tokenVersion bump or deactivation", async () => {
  const userState = {
    id: "user-rev-1",
    email: "member@saluxury.com",
    fullName: "Ada Member",
    phone: "+2348012345678",
    role: "CUSTOMER" as const,
    storeSlug: brandConfig.storeSlug,
    isActive: true,
    tokenVersion: 0,
  };

  setDbForTests({
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        where.id === userState.id ? { ...userState } : null,
    },
  } as unknown as PrismaClient);

  const app = await buildServer();
  try {
    const token = app.jwt.sign({
      sub: userState.id,
      email: userState.email,
      role: userState.role,
      storeSlug: userState.storeSlug,
      tv: 0,
      aud: "customer",
    });

    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/auth/me",
          headers: { authorization: `Bearer ${token}` },
        })
      ).statusCode,
      200
    );

    userState.tokenVersion = 1;
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/auth/me",
          headers: { authorization: `Bearer ${token}` },
        })
      ).statusCode,
      401
    );

    const token2 = app.jwt.sign({
      sub: userState.id,
      email: userState.email,
      role: userState.role,
      storeSlug: userState.storeSlug,
      tv: 1,
      aud: "customer",
    });
    userState.isActive = false;
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/auth/me",
          headers: { authorization: `Bearer ${token2}` },
        })
      ).statusCode,
      401
    );
  } finally {
    setDbForTests(null);
    await app.close();
  }
});

test("Mock-DB route test: STAFF RBAC, fulfilment state machine, atomic conflict (409) & safe CMS links", async () => {
  const staffUser = {
    id: "staff-1",
    email: "staff@saluxury.com",
    fullName: "Studio Staff",
    phone: null,
    role: "STAFF" as const,
    storeSlug: brandConfig.storeSlug,
    isActive: true,
    tokenVersion: 0,
  };

  const unpaidOrder = {
    id: "ord-unpaid",
    storeSlug: brandConfig.storeSlug,
    orderNumber: "SAL-UNPAID0001",
    customerName: "Client One",
    customerEmail: "client@example.com",
    shippingZoneName: "Lagos",
    status: "PENDING_PAYMENT" as const,
    totalMinor: 10000000,
    currency: "NGN",
    promoCodeUsed: null,
    trackingNote: null,
    createdAt: new Date(),
  };

  const paidOrder = {
    ...unpaidOrder,
    id: "ord-paid",
    orderNumber: "SAL-PAID000001",
    status: "PAID" as const,
  };

  let simulateConcurrentOrderRace = false;

  const storeCfg = {
    id: "cfg-1",
    storeSlug: brandConfig.storeSlug,
    brandName: "SA Luxury",
    tagline: "Elevated Apparel",
    whatsappNumber: "+2348000000000",
    supportEmail: "concierge@saluxury.com",
    defaultCurrency: "NGN",
    usdExchangeRate: 1600,
    gbpExchangeRate: 2000,
    usdEnabled: true,
    gbpEnabled: true,
    freeShippingThresholdMinor: 15000000,
  };

  const mockDb = {
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        where.id === staffUser.id ? { ...staffUser } : null,
    },
    order: {
      findFirst: async ({ where }: { where: { id?: string } }) =>
        where.id === unpaidOrder.id
          ? { ...unpaidOrder }
          : where.id === paidOrder.id
            ? { ...paidOrder }
            : null,
      findUnique: async ({ where }: { where: { id?: string } }) =>
        where.id === paidOrder.id ? { ...paidOrder, status: "PROCESSING" } : null,
      updateMany: async () => ({ count: simulateConcurrentOrderRace ? 0 : 1 }),
    },
    storeConfig: {
      findUnique: async () => ({ ...storeCfg }),
    },
    auditLog: {
      create: async () => ({}),
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mockDb),
  };

  setDbForTests(mockDb as unknown as PrismaClient);

  const app = await buildServer();
  try {
    const staffToken = app.jwt.sign({
      sub: staffUser.id,
      email: staffUser.email,
      role: "STAFF",
      storeSlug: staffUser.storeSlug,
      tv: 0,
      aud: "admin",
    });
    const authHeaders = { authorization: `Bearer ${staffToken}` };

    // STAFF blocked (403) from staff management, invites, promos, shipping zones, WhatsApp changes
    assert.equal(
      (await app.inject({ method: "GET", url: "/api/v1/admin/staff", headers: authHeaders }))
        .statusCode,
      403
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/admin/promo-codes",
          headers: authHeaders,
          payload: { code: "FREE99", type: "PERCENTAGE", value: 99 },
        })
      ).statusCode,
      403
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/admin/shipping-zones",
          headers: authHeaders,
          payload: {
            name: "Free Zone",
            regionCode: "NG-LA",
            feeMinor: 0,
            estimatedDays: "1 day",
          },
        })
      ).statusCode,
      403
    );
    assert.equal(
      (
        await app.inject({
          method: "PUT",
          url: "/api/v1/admin/store-config",
          headers: authHeaders,
          payload: {
            brandName: "SA Luxury",
            tagline: "Elevated Apparel",
            whatsappNumber: "+2349999999999",
            supportEmail: "concierge@saluxury.com",
            defaultCurrency: "NGN",
            usdExchangeRate: 1600,
            gbpExchangeRate: 2000,
            usdEnabled: true,
            gbpEnabled: true,
            freeShippingThresholdMinor: 15000000,
          },
        })
      ).statusCode,
      403
    );

    // External phishing URL in CMS section CTA rejected with 400
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/admin/store-config/sections",
          headers: authHeaders,
          payload: {
            type: "HERO",
            title: "New Drop",
            ctaLabel: "Shop Now",
            ctaHref: "https://fake-paystack.evil/steal",
          },
        })
      ).statusCode,
      400
    );

    // Order state machine + STAFF boundaries
    assert.equal(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/admin/orders/${unpaidOrder.id}/status`,
          headers: authHeaders,
          payload: { status: "PAID" },
        })
      ).statusCode,
      403
    );
    assert.equal(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/admin/orders/${unpaidOrder.id}/status`,
          headers: authHeaders,
          payload: { status: "DISPATCHED" },
        })
      ).statusCode,
      400
    );
    assert.equal(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/admin/orders/${paidOrder.id}/status`,
          headers: authHeaders,
          payload: { status: "CANCELLED" },
        })
      ).statusCode,
      403
    );

    // Concurrent status change returns 409 Conflict instead of clobbering
    simulateConcurrentOrderRace = true;
    assert.equal(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/admin/orders/${paidOrder.id}/status`,
          headers: authHeaders,
          payload: { status: "PROCESSING" },
        })
      ).statusCode,
      409
    );

    // Normal PAID -> PROCESSING transition by STAFF succeeds (200)
    simulateConcurrentOrderRace = false;
    assert.equal(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/admin/orders/${paidOrder.id}/status`,
          headers: authHeaders,
          payload: { status: "PROCESSING" },
        })
      ).statusCode,
      200
    );
  } finally {
    setDbForTests(null);
    await app.close();
  }
});

test("Mock-DB route test: guest-order userId isolation & post-grace /checkout/verify PII guard", async () => {
  const attackerUser = {
    id: "attacker-id",
    email: "victim@gmail.com",
    fullName: "Attacker",
    phone: null,
    role: "CUSTOMER" as const,
    storeSlug: brandConfig.storeSlug,
    isActive: true,
    tokenVersion: 0,
  };

  const oldPaidAt = new Date(Date.now() - 2 * 60 * 60 * 1000); // Paid 2 hours ago
  const victimGuestOrder = {
    id: "ord-victim-1",
    storeSlug: brandConfig.storeSlug,
    orderNumber: "SAL-A1B2C3D4E5",
    userId: null,
    customerEmail: "victim@gmail.com",
    customerName: "Real Victim",
    customerPhone: "+2348099999999",
    whatsappUpdates: true,
    shippingZoneName: "Lagos Island",
    shippingAddress: { street: "10 Banana Island Rd", city: "Lagos", state: "Lagos" },
    currency: "NGN",
    subtotalMinor: 5000000,
    discountMinor: 0,
    shippingFeeMinor: 0,
    totalMinor: 5000000,
    chargedAmountMinor: 5000000,
    promoCodeUsed: null,
    paymentProvider: "paystack",
    paymentReference: "ref-old-history-1",
    status: "PAID" as const,
    paidAt: oldPaidAt,
    autoExpiredAt: null,
    stockShortage: false,
    trackingNote: "Updated by admin just now",
    createdAt: oldPaidAt,
    // Even if admin edited the order 1 second ago (`updatedAt = now`), grace window uses immutable `paidAt`
    updatedAt: new Date(),
    items: [],
  };

  setDbForTests({
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        where.id === attackerUser.id ? { ...attackerUser } : null,
    },
    order: {
      findUnique: async ({
        where,
      }: {
        where: { orderNumber?: string; paymentReference?: string };
      }) =>
        where.orderNumber === victimGuestOrder.orderNumber ||
        where.paymentReference === victimGuestOrder.paymentReference
          ? { ...victimGuestOrder }
          : null,
      findMany: async ({ where }: { where: { userId?: string } }) =>
        where.userId === victimGuestOrder.userId ? [victimGuestOrder] : [],
    },
  } as unknown as PrismaClient);

  const app = await buildServer();
  try {
    const attackerToken = app.jwt.sign({
      sub: attackerUser.id,
      email: attackerUser.email,
      role: "CUSTOMER",
      storeSlug: attackerUser.storeSlug,
      tv: 0,
      aud: "customer",
    });

    const histRes = await app.inject({
      method: "GET",
      url: "/api/v1/customer/orders",
      headers: { authorization: `Bearer ${attackerToken}` },
    });
    assert.equal(histRes.statusCode, 200);
    assert.deepEqual(histRes.json().items, []);

    const directRes = await app.inject({
      method: "GET",
      url: `/api/v1/orders/${victimGuestOrder.orderNumber}`,
      headers: { authorization: `Bearer ${attackerToken}` },
    });
    assert.equal(directRes.statusCode, 401);

    // Replaying an old payment reference (>10 min after verification) no longer exposes PII
    const staleVerifyRes = await app.inject({
      method: "POST",
      url: "/api/v1/checkout/verify",
      payload: { reference: victimGuestOrder.paymentReference, provider: "paystack" },
    });
    assert.equal(staleVerifyRes.statusCode, 401);

    // Valid signed tracking token in header DOES unlock the order
    const validTrackingToken = signOrderTrackingToken(
      victimGuestOrder.orderNumber,
      victimGuestOrder.customerEmail
    );
    const tokenRes = await app.inject({
      method: "GET",
      url: `/api/v1/orders/${victimGuestOrder.orderNumber}`,
      headers: { "x-order-token": validTrackingToken },
    });
    assert.equal(tokenRes.statusCode, 200);
    assert.equal(tokenRes.json().orderNumber, victimGuestOrder.orderNumber);
  } finally {
    setDbForTests(null);
    await app.close();
  }
});

test("Mock-DB route test: admin cookie restricted to Admin Studio Origin (blocks storefront XSS pivot) & CSRF guard", async () => {
  const ownerUser = {
    id: "owner-1",
    email: "owner@saluxury.com",
    fullName: "Store Owner",
    phone: null,
    role: "OWNER" as const,
    storeSlug: brandConfig.storeSlug,
    isActive: true,
    tokenVersion: 0,
  };

  setDbForTests({
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        where.id === ownerUser.id ? { ...ownerUser } : null,
    },
    product: { count: async () => 0 },
    category: { count: async () => 0 },
    shippingZone: { count: async () => 0 },
    variant: { findMany: async () => [], count: async () => 0 },
    order: { findMany: async () => [], count: async () => 0, aggregate: async () => ({ _sum: { totalMinor: 0 } }) },
  } as unknown as PrismaClient);

  const app = await buildServer();
  try {
    const customerCookieJwt = app.jwt.sign({
      sub: ownerUser.id,
      email: ownerUser.email,
      role: "OWNER",
      storeSlug: ownerUser.storeSlug,
      tv: 0,
      aud: "customer",
    });
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/overview",
          headers: { cookie: `${CUSTOMER_COOKIE_NAME}=${customerCookieJwt}` },
        })
      ).statusCode,
      401
    );

    const adminCookieJwt = app.jwt.sign({
      sub: ownerUser.id,
      email: ownerUser.email,
      role: "OWNER",
      storeSlug: ownerUser.storeSlug,
      tv: 0,
      aud: "admin",
    });

    // Storefront origin (http://localhost:3000) CANNOT use the admin cookie even for GET reads!
    const storefrontPivotRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
      headers: {
        cookie: `${ADMIN_COOKIE_NAME}=${adminCookieJwt}`,
        origin: "http://localhost:3000",
        "x-requested-with": "saluxury-client",
      },
    });
    assert.equal(storefrontPivotRes.statusCode, 403);

    // Admin origin (http://localhost:3001) CAN use the admin cookie for GET reads
    const adminOriginRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
      headers: {
        cookie: `${ADMIN_COOKIE_NAME}=${adminCookieJwt}`,
        origin: "http://localhost:3001",
      },
    });
    assert.equal(adminOriginRes.statusCode, 200);

    // Mutating admin cookie request without X-Requested-With fails CSRF (403)
    const csrfBlockedRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: {
        cookie: `${ADMIN_COOKIE_NAME}=${adminCookieJwt}`,
        origin: "http://localhost:3001",
      },
      payload: { audience: "admin" },
    });
    assert.equal(csrfBlockedRes.statusCode, 403);

    // Mutating admin cookie request with admin origin + X-Requested-With succeeds (200)
    const csrfOkRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: {
        cookie: `${ADMIN_COOKIE_NAME}=${adminCookieJwt}`,
        origin: "http://localhost:3001",
        "x-requested-with": "saluxury-client",
      },
      payload: { audience: "admin" },
    });
    assert.equal(csrfOkRes.statusCode, 200);
  } finally {
    setDbForTests(null);
    await app.close();
  }
});

test("Mock-DB unit test: promo reservation & stale abandoned-order cleanup releases promo slots", async () => {
  let usedCount = 0;
  const maxUses = 1;
  let releasedCalls = 0;

  setDbForTests({
    promoCode: {
      findUnique: async () => ({
        id: "promo-1",
        storeSlug: brandConfig.storeSlug,
        code: "ONEUSE",
        type: "PERCENTAGE",
        value: 20,
        minOrderMinor: null,
        maxUses,
        usedCount,
        expiresAt: null,
        isActive: true,
      }),
    },
    order: {
      findMany: async () => [
        { id: "ord-stale-1", storeSlug: brandConfig.storeSlug, promoCodeUsed: "ONEUSE" },
        { id: "ord-just-paid", storeSlug: brandConfig.storeSlug, promoCodeUsed: "ONEUSE" },
      ],
      updateMany: async ({ where }: { where: { id: string } }) => ({
        // Simulate ord-just-paid already transitioning to PAID before cleanup ran
        count: where.id === "ord-stale-1" ? 1 : 0,
      }),
    },
    $executeRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join(" ");
      if (sql.includes("+ 1")) {
        if (usedCount < maxUses) {
          usedCount += 1;
          return 1;
        }
        return 0;
      }
      if (sql.includes("- 1")) {
        usedCount = Math.max(0, usedCount - 1);
        releasedCalls += 1;
        return 1;
      }
      return 0;
    },
  } as unknown as PrismaClient);

  try {
    const [r1, r2] = await Promise.all([
      reservePromoSlot(brandConfig.storeSlug, "ONEUSE", 10_000_000),
      reservePromoSlot(brandConfig.storeSlug, "ONEUSE", 10_000_000),
    ]);
    assert.equal([r1, r2].filter((r) => r.reserved).length, 1);
    assert.equal(usedCount, 1);

    // Cleanup cancels ord-stale-1 and releases its promo slot, while skipping ord-just-paid
    const cleanup = await expireStalePendingOrders(180);
    assert.equal(cleanup.expiredCount, 1);
    assert.equal(cleanup.releasedPromos, 1);
    assert.equal(releasedCalls, 1);
    assert.equal(usedCount, 0);
  } finally {
    setDbForTests(null);
  }
});

test("Mock-DB unit test: late payment recovers auto-expired order to PAID, alerts owner & tracks per-item stockDeducted", async () => {
  const auditActions: string[] = [];
  const deductedItemIds = new Set<string>();
  const variantStock: Record<string, number> = { "v-in-stock": 3, "v-out-of-stock": 0 };

  const autoExpiredOrder = {
    id: "ord-late-1",
    storeSlug: brandConfig.storeSlug,
    orderNumber: "SAL-LATEPAY001",
    customerEmail: "late@example.com",
    customerName: "Ada Late",
    customerPhone: "+2348012345678",
    whatsappUpdates: true,
    shippingZoneName: "Lagos",
    shippingAddress: {},
    currency: "NGN",
    subtotalMinor: 10000000,
    discountMinor: 0,
    shippingFeeMinor: 0,
    totalMinor: 10000000,
    promoCodeUsed: "VIP10",
    paymentProvider: "paystack",
    paymentReference: "ref-late-1",
    status: "CANCELLED" as "PENDING_PAYMENT" | "PAID" | "CANCELLED",
    paidAt: null as Date | null,
    autoExpiredAt: new Date(Date.now() - 60_000),
    stockShortage: false,
    trackingNote: "Automatically cancelled after payment timeout.",
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
    items: [
      {
        id: "item-1",
        variantId: "v-in-stock",
        productTitle: "Linen Shirt",
        colorwayName: "Sand",
        size: "M",
        sku: "SKU-1",
        unitPriceMinor: 5000000,
        quantity: 1,
        stockDeducted: false,
      },
      {
        id: "item-2",
        variantId: "v-out-of-stock",
        productTitle: "Silk Dress",
        colorwayName: "Onyx",
        size: "S",
        sku: "SKU-2",
        unitPriceMinor: 5000000,
        quantity: 1,
        stockDeducted: false,
      },
    ],
  };

  let promoReincremented = 0;

  const mockDb = {
    order: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status: string; paidAt?: null };
        data: { status: "PAID"; paidAt: Date };
      }) => {
        if (where.id !== autoExpiredOrder.id) return { count: 0 };
        if (where.status === "PENDING_PAYMENT" && autoExpiredOrder.status === "PENDING_PAYMENT") {
          autoExpiredOrder.status = data.status;
          autoExpiredOrder.paidAt = data.paidAt;
          return { count: 1 };
        }
        if (
          where.status === "CANCELLED" &&
          where.paidAt === null &&
          autoExpiredOrder.status === "CANCELLED" &&
          autoExpiredOrder.paidAt === null
        ) {
          autoExpiredOrder.status = data.status;
          autoExpiredOrder.paidAt = data.paidAt;
          return { count: 1 };
        }
        return { count: 0 };
      },
      findUnique: async () => ({ ...autoExpiredOrder }),
      update: async ({
        data,
      }: {
        data: { stockShortage?: boolean; trackingNote?: string | null };
      }) => {
        if (data.stockShortage !== undefined) autoExpiredOrder.stockShortage = data.stockShortage;
        if (data.trackingNote !== undefined) autoExpiredOrder.trackingNote = data.trackingNote ?? "";
        return { ...autoExpiredOrder };
      },
    },
    variant: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; stockQty: { gte: number } };
        data: { stockQty: { decrement: number } };
      }) => {
        const cur = variantStock[where.id] ?? 0;
        if (cur >= where.stockQty.gte) {
          variantStock[where.id] = cur - data.stockQty.decrement;
          return { count: 1 };
        }
        return { count: 0 };
      },
    },
    orderItem: {
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { stockDeducted: boolean };
      }) => {
        if (data.stockDeducted) deductedItemIds.add(where.id);
        return {};
      },
    },
    auditLog: {
      create: async ({ data }: { data: { action: string } }) => {
        auditActions.push(data.action);
        return {};
      },
    },
    $executeRaw: async () => {
      promoReincremented += 1;
      return 1;
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mockDb),
  };

  setDbForTests(mockDb as unknown as PrismaClient);
  try {
    const recovered = await markOrderPaidAtomically(autoExpiredOrder.id);
    assert.ok(recovered);
    assert.equal(recovered.status, "PAID");
    assert.equal(recovered.stockShortage, true);
    assert.ok(recovered.trackingNote?.includes("LATE PAYMENT AFTER TIMEOUT"));
    // Only the in-stock item was deducted & marked stockDeducted=true; out-of-stock item was NOT
    assert.equal(variantStock["v-in-stock"], 2);
    assert.equal(variantStock["v-out-of-stock"], 0);
    assert.equal(deductedItemIds.has("item-1"), true);
    assert.equal(deductedItemIds.has("item-2"), false);
    assert.equal(promoReincremented, 1);
    assert.ok(auditActions.includes("LATE_PAYMENT_RECOVERED"));
  } finally {
    setDbForTests(null);
  }
});

test("Mock-DB unit test: pre-cancel reconciliation rescues paid Stripe orders, recovers manual-cancel unpaid orders & resolves live owner alert recipients", async () => {
  const paidStripeOrder = {
    id: "ord-stripe-closed-tab",
    storeSlug: brandConfig.storeSlug,
    orderNumber: "SAL-STRIPE9999",
    customerEmail: "abroad@example.com",
    customerName: "Chidi Abroad",
    customerPhone: "+447700900123",
    whatsappUpdates: false,
    shippingZoneName: "International DHL",
    shippingAddress: {},
    currency: "GBP",
    subtotalMinor: 10000000,
    discountMinor: 0,
    shippingFeeMinor: 0,
    totalMinor: 10000000,
    chargedAmountMinor: 5000,
    promoCodeUsed: null,
    paymentProvider: "stripe",
    paymentReference: "cs_live_paid_tab_closed",
    status: "PENDING_PAYMENT" as "PENDING_PAYMENT" | "PAID" | "CANCELLED",
    paidAt: null as Date | null,
    autoExpiredAt: null as Date | null,
    stockShortage: false,
    trackingNote: null as string | null,
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
    items: [],
  };

  const manualCancelledUnpaid = {
    ...paidStripeOrder,
    id: "ord-manual-cancel-unpaid",
    orderNumber: "SAL-MANCAN0001",
    paymentProvider: "paystack",
    paymentReference: "ref-manual-cancel",
    status: "CANCELLED" as "PENDING_PAYMENT" | "PAID" | "CANCELLED",
    paidAt: null as Date | null,
    autoExpiredAt: null as Date | null,
  };

  const paidThenCancelled = {
    ...paidStripeOrder,
    id: "ord-paid-then-cancelled",
    orderNumber: "SAL-PAIDCAN001",
    status: "CANCELLED" as "PENDING_PAYMENT" | "PAID" | "CANCELLED",
    paidAt: new Date(Date.now() - 60_000) as Date | null,
    autoExpiredAt: null as Date | null,
  };

  const ordersById: Record<string, typeof paidStripeOrder> = {
    [paidStripeOrder.id]: paidStripeOrder,
    [manualCancelledUnpaid.id]: manualCancelledUnpaid,
    [paidThenCancelled.id]: paidThenCancelled,
  };

  const mockDb = {
    user: {
      findMany: async () => [{ email: "founder@saluxury.com" }],
    },
    storeConfig: {
      findUnique: async () => ({ supportEmail: "ops@saluxury.com" }),
    },
    order: {
      findMany: async () => [paidStripeOrder],
      findUnique: async ({ where }: { where: { id: string } }) =>
        ordersById[where.id] ? { ...ordersById[where.id]! } : null,
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status: string; paidAt?: null };
        data: { status: "PAID" | "CANCELLED"; paidAt?: Date };
      }) => {
        const target = ordersById[where.id];
        if (!target) return { count: 0 };
        if (where.status === "PENDING_PAYMENT" && target.status === "PENDING_PAYMENT") {
          target.status = data.status;
          if (data.paidAt) target.paidAt = data.paidAt;
          return { count: 1 };
        }
        if (
          where.status === "CANCELLED" &&
          where.paidAt === null &&
          target.status === "CANCELLED" &&
          target.paidAt === null
        ) {
          target.status = data.status;
          if (data.paidAt) target.paidAt = data.paidAt;
          return { count: 1 };
        }
        return { count: 0 };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { stockShortage?: boolean; trackingNote?: string | null };
      }) => {
        const target = ordersById[where.id]!;
        if (data.stockShortage !== undefined) target.stockShortage = data.stockShortage;
        if (data.trackingNote !== undefined) target.trackingNote = data.trackingNote;
        return { ...target };
      },
    },
    auditLog: { create: async () => ({}) },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mockDb),
  };

  setDbForTests(mockDb as unknown as PrismaClient);
  try {
    // 1. Live owner alert recipients resolve OWNER login emails + Admin supportEmail
    const recipients = await resolveOwnerAlertRecipients(brandConfig.storeSlug);
    assert.deepEqual(recipients.sort(), ["founder@saluxury.com", "ops@saluxury.com"]);

    // 2. Cleanup job queries provider first: Stripe order paid before customer closed tab is rescued to PAID
    const res = await expireStalePendingOrders(180, async () => true);
    assert.equal(res.reconciledPaidCount, 1);
    assert.equal(res.expiredCount, 0);
    assert.equal(paidStripeOrder.status, "PAID");

    // 3. Manually cancelled unpaid order paid afterward IS recovered to PAID with manual-cancel note
    const recoveredManual = await markOrderPaidAtomically(manualCancelledUnpaid.id);
    assert.ok(recoveredManual);
    assert.equal(recoveredManual.status, "PAID");
    assert.ok(recoveredManual.trackingNote?.includes("LATE PAYMENT AFTER MANUAL CANCEL"));

    // 4. Previously paid-then-cancelled order (`paidAt !== null`) is NEVER wrongly resurrected
    const stayCancelled = await markOrderPaidAtomically(paidThenCancelled.id);
    assert.ok(stayCancelled);
    assert.equal(stayCancelled.status, "CANCELLED");
  } finally {
    setDbForTests(null);
  }
});
