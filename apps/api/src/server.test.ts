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
  hashToken,
  redactUrlForLogs,
  safeEqual,
  signOrderTrackingToken,
  verifyOrderTrackingToken,
} from "./utils/security";
import { reservePromoSlot, resolveSafeCallbackUrl } from "./routes/checkout";
import { verifyPaystackWebhookSignature } from "./services/payments";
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
      "/api/v1/admin/overview",
      "/api/v1/admin/products",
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

test("Security: validateJwtSecret & parseTrustProxyHops enforce safe defaults", () => {
  assert.throws(() => validateJwtSecret(undefined), /JWT_SECRET/);
  assert.throws(() => validateJwtSecret(""), /JWT_SECRET/);
  assert.throws(() => validateJwtSecret("too-short-secret"), /JWT_SECRET/);
  assert.throws(() => validateJwtSecret("saluxury-dev-jwt-secret-change-in-prod"), /JWT_SECRET/);
  const strong = "a".repeat(64);
  assert.equal(validateJwtSecret(strong), strong);

  // Prod defaults to exact 1 hop (never trustProxy: true); dev defaults to 0
  assert.equal(parseTrustProxyHops(undefined, true), 1);
  assert.equal(parseTrustProxyHops(undefined, false), 0);
  assert.equal(parseTrustProxyHops("2", true), 2);
  assert.throws(() => parseTrustProxyHops("-1", true));
});

test("Security: rate limiting cannot be bypassed via spoofed X-Forwarded-For headers", async () => {
  const app = await buildServer();
  try {
    // /auth/forgot-password has max: 5 per 15m; sending 6 requests with 6 different spoofed IPs
    // must hit 429 on the 6th request because trustProxy is NOT blindly true.
    let status6 = 0;
    for (let i = 1; i <= 6; i++) {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/forgot-password",
        headers: {
          "x-forwarded-for": `203.0.113.${i}`,
        },
        payload: { email: "concierge@saluxury.com" },
      });
      if (i === 6) status6 = res.statusCode;
    }
    assert.equal(status6, 429, "Expected 429 Too Many Requests despite spoofed X-Forwarded-For");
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
  // Expired tracking token must fail verification
  const expiredToken = signOrderTrackingToken("SAL-A1B2C3D4E5", "client@example.com", -10);
  assert.equal(verifyOrderTrackingToken(expiredToken, "SAL-A1B2C3D4E5", "client@example.com"), false);

  // Sensitive query params are stripped before logging
  const redacted = redactUrlForLogs(
    "/api/v1/orders/SAL-123?t=secret-token&email=victim@gmail.com&reference=ref123"
  );
  assert.equal(redacted.includes("secret-token"), false);
  assert.equal(redacted.includes("victim@gmail.com"), false);
  assert.equal(redacted.includes("ref123"), false);
});

test("Security: reset-password, bootstrap-owner (24+ char SETUP_TOKEN), phone validation, cart cap & callback allow-list", async () => {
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

    // Weak 8-char setupToken must be rejected (minimum is 24 chars)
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

    // Phone containing '@' rejected to prevent email login shadowing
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

    // Oversized cart (>50 items) rejected with 400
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

test("Security: Paystack webhook rejects short/malformed signature with 401 instead of 500", async () => {
  assert.equal(verifyPaystackWebhookSignature('{"event":"charge.success"}', "short"), false);

  const app = await buildServer();
  try {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/paystack",
      headers: {
        "content-type": "application/json",
        "x-paystack-signature": "short-bad-sig",
      },
      payload: JSON.stringify({ event: "charge.success", data: { reference: "fake" } }),
    });
    assert.equal(res.statusCode, 401);
  } finally {
    await app.close();
  }
});

// =============================================================================
// BEHAVIORAL INTEGRATION TESTS (Token revocation, STAFF 403 RBAC, Order Access,
// Promo Cap, Separate Cookies & CSRF)
// =============================================================================

test("Integration: token revocation immediately invalidates prior JWTs on tokenVersion bump or deactivation", async () => {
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

    // Active session succeeds
    const okRes = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(okRes.statusCode, 200);

    // Password reset / logout-all increments tokenVersion -> old token immediately rejected
    userState.tokenVersion = 1;
    const revokedRes = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(revokedRes.statusCode, 401);

    // Re-mint with tv=1, then deactivate account -> immediately rejected
    const token2 = app.jwt.sign({
      sub: userState.id,
      email: userState.email,
      role: userState.role,
      storeSlug: userState.storeSlug,
      tv: 1,
      aud: "customer",
    });
    userState.isActive = false;
    const deactivatedRes = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token2}` },
    });
    assert.equal(deactivatedRes.statusCode, 401);
  } finally {
    setDbForTests(null);
    await app.close();
  }
});

test("Integration: STAFF gets 403 on owner-only routes and cannot fulfil unpaid orders or cancel paid orders", async () => {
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

  setDbForTests({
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
      update: async ({ where, data }: { where: { id: string }; data: { status: string } }) => ({
        ...(where.id === paidOrder.id ? paidOrder : unpaidOrder),
        status: data.status,
      }),
    },
    storeConfig: {
      findUnique: async () => ({ ...storeCfg }),
    },
    auditLog: {
      create: async () => ({}),
    },
  } as unknown as PrismaClient);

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

    // 1. STAFF blocked (403) from staff management, invites, promo creation, shipping zones
    assert.equal(
      (await app.inject({ method: "GET", url: "/api/v1/admin/staff", headers: authHeaders }))
        .statusCode,
      403
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/admin/staff/invite",
          headers: authHeaders,
          payload: { email: "new@saluxury.com", role: "OWNER" },
        })
      ).statusCode,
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

    // 2. STAFF blocked (403) from changing WhatsApp concierge number or exchange rates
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

    // 3. STAFF blocked from marking unpaid order PAID (403), cancelling paid order (403),
    //    or jumping PENDING_PAYMENT -> DISPATCHED (400)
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

    // 4. STAFF IS allowed to advance an already-PAID order to PROCESSING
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

test("Integration: registering with a victim's email cannot access their guest orders (strict userId binding)", async () => {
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

  const victimGuestOrder = {
    id: "ord-victim-1",
    storeSlug: brandConfig.storeSlug,
    orderNumber: "SAL-A1B2C3D4E5",
    userId: null, // Placed as guest!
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
    promoCodeUsed: null,
    paymentProvider: "paystack",
    paymentReference: "ref-1",
    status: "PAID" as const,
    stockShortage: false,
    trackingNote: null,
    createdAt: new Date(),
    items: [],
  };

  setDbForTests({
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        where.id === attackerUser.id ? { ...attackerUser } : null,
    },
    order: {
      findUnique: async ({ where }: { where: { orderNumber?: string } }) =>
        where.orderNumber === victimGuestOrder.orderNumber ? { ...victimGuestOrder } : null,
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

    // Attacker's /customer/orders MUST NOT include the guest order matching their claimed email
    const histRes = await app.inject({
      method: "GET",
      url: "/api/v1/customer/orders",
      headers: { authorization: `Bearer ${attackerToken}` },
    });
    assert.equal(histRes.statusCode, 200);
    assert.deepEqual(histRes.json().items, []);

    // Attacker's session alone MUST NOT unlock GET /orders/:orderNumber for the guest order
    const directRes = await app.inject({
      method: "GET",
      url: `/api/v1/orders/${victimGuestOrder.orderNumber}`,
      headers: { authorization: `Bearer ${attackerToken}` },
    });
    assert.equal(directRes.statusCode, 401);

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

test("Integration: separate session cookies isolate Storefront vs Admin & CSRF blocks cross-site mutations", async () => {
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
  } as unknown as PrismaClient);

  const app = await buildServer();
  try {
    // Customer-audience cookie cannot authenticate Admin Studio endpoints even if user is OWNER
    const customerCookieJwt = app.jwt.sign({
      sub: ownerUser.id,
      email: ownerUser.email,
      role: "OWNER",
      storeSlug: ownerUser.storeSlug,
      tv: 0,
      aud: "customer",
    });
    const wrongCookieRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview",
      headers: { cookie: `${CUSTOMER_COOKIE_NAME}=${customerCookieJwt}` },
    });
    assert.equal(wrongCookieRes.statusCode, 401);

    // Cookie-authenticated mutating request without X-Requested-With fails CSRF (403)
    const adminCookieJwt = app.jwt.sign({
      sub: ownerUser.id,
      email: ownerUser.email,
      role: "OWNER",
      storeSlug: ownerUser.storeSlug,
      tv: 0,
      aud: "admin",
    });
    const csrfBlockedRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie: `${ADMIN_COOKIE_NAME}=${adminCookieJwt}` },
      payload: { audience: "admin" },
    });
    assert.equal(csrfBlockedRes.statusCode, 403);

    // With X-Requested-With header, cookie logout succeeds (200)
    const csrfOkRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: {
        cookie: `${ADMIN_COOKIE_NAME}=${adminCookieJwt}`,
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

test("Integration: atomic promo reservation enforces maxUses=1 under concurrent checkouts", async () => {
  let usedCount = 0;
  const maxUses = 1;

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
    $executeRaw: async () => {
      if (usedCount < maxUses) {
        usedCount += 1;
        return 1;
      }
      return 0;
    },
  } as unknown as PrismaClient);

  try {
    const [r1, r2, r3] = await Promise.all([
      reservePromoSlot(brandConfig.storeSlug, "ONEUSE", 10_000_000),
      reservePromoSlot(brandConfig.storeSlug, "ONEUSE", 10_000_000),
      reservePromoSlot(brandConfig.storeSlug, "ONEUSE", 10_000_000),
    ]);
    const winners = [r1, r2, r3].filter((r) => r.reserved);
    assert.equal(winners.length, 1, "Exactly one concurrent checkout may reserve a maxUses=1 promo");
    assert.equal(winners[0]!.discountMinor, 2_000_000);
    assert.equal(usedCount, 1);
  } finally {
    setDbForTests(null);
  }
});
