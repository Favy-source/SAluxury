import type { FastifyReply, FastifyRequest } from "fastify";
import { brandConfig } from "@saluxury/brand-config";
import type { UserRole } from "@saluxury/types";
import { getDb } from "../db";
import { env } from "../env";

export type SessionAudience = "customer" | "admin";

// Separate cookies isolate Storefront customer sessions from Merchant Admin sessions:
// signing in on the storefront cannot overwrite an admin session, and a customer cookie
// is never accepted by admin/owner endpoints.
export const CUSTOMER_COOKIE_NAME = "saluxury_customer_session";
export const ADMIN_COOKIE_NAME = "saluxury_admin_session";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  storeSlug: string;
  tv: number;
  aud: SessionAudience;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}

function cookieNameFor(audience: SessionAudience): string {
  return audience === "admin" ? ADMIN_COOKIE_NAME : CUSTOMER_COOKIE_NAME;
}

export function setSessionCookie(
  reply: FastifyReply,
  token: string,
  maxAgeSeconds: number,
  audience: SessionAudience
) {
  reply.setCookie(cookieNameFor(audience), token, {
    httpOnly: true,
    secure: env.isProd || env.cookieSameSite === "none",
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(reply: FastifyReply, audience: SessionAudience) {
  reply.clearCookie(cookieNameFor(audience), {
    httpOnly: true,
    secure: env.isProd || env.cookieSameSite === "none",
    sameSite: env.cookieSameSite,
    path: "/",
  });
}

/**
 * Extracts raw JWT either from `Authorization: Bearer <token>` (mobile/API clients)
 * or from the scoped HttpOnly cookie (`saluxury_admin_session` vs `saluxury_customer_session`).
 */
function extractToken(
  request: FastifyRequest,
  audience: SessionAudience
): { token: string; source: "bearer" | "cookie" } | null {
  const authHeader = request.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: "bearer" };
  }

  const cookieToken = request.cookies?.[cookieNameFor(audience)];
  if (typeof cookieToken === "string" && cookieToken.trim()) {
    return { token: cookieToken.trim(), source: "cookie" };
  }

  return null;
}

/**
 * CSRF protection for cookie-authenticated mutating requests (including multipart uploads & logout).
 * Requires the custom `X-Requested-With: saluxury-client` header (triggers CORS preflight and cannot
 * be attached by cross-site forms) AND validates `Origin` against allow-listed origins when present.
 */
export function hasValidCsrfProof(request: FastifyRequest): boolean {
  if (!STATE_CHANGING_METHODS.has(request.method.toUpperCase())) {
    return true;
  }

  const requestedWith = request.headers["x-requested-with"];
  if (requestedWith !== "saluxury-client") {
    return false;
  }

  const origin = request.headers.origin;
  if (typeof origin === "string" && origin.length > 0 && env.corsOrigins.length > 0) {
    if (!env.corsOrigins.includes(origin)) {
      return false;
    }
  }

  return true;
}

function getAdminOrigin(): string | null {
  try {
    return new URL(env.adminAppUrl).origin;
  } catch {
    return null;
  }
}

/**
 * Ensures admin session cookies can NEVER be used from the customer storefront origin
 * (or any non-admin origin), even for GET reads—blocking storefront XSS from reaching admin APIs.
 */
function hasValidAdminCookieOrigin(request: FastifyRequest): boolean {
  const adminOrigin = getAdminOrigin();
  if (!adminOrigin) return false;

  const originHeader = request.headers.origin;
  if (typeof originHeader === "string" && originHeader.length > 0) {
    return originHeader === adminOrigin;
  }

  const refererHeader = request.headers.referer;
  if (typeof refererHeader === "string" && refererHeader.length > 0) {
    try {
      return new URL(refererHeader).origin === adminOrigin;
    } catch {
      return false;
    }
  }

  // Same-origin non-browser or direct test calls without Origin/Referer
  return true;
}

/**
 * Verifies the JWT signature + audience AND checks the live database record to ensure the user
 * is still active, belongs to this store, and has a matching tokenVersion.
 */
async function verifyAndHydrateSession(
  request: FastifyRequest,
  audience: SessionAudience
): Promise<{ ok: true } | { ok: false; status: 401 | 403; message: string }> {
  const extracted = extractToken(request, audience);
  if (!extracted) {
    return { ok: false, status: 401, message: "Authentication required." };
  }

  if (extracted.source === "cookie") {
    if (audience === "admin" && !hasValidAdminCookieOrigin(request)) {
      return {
        ok: false,
        status: 403,
        message: "Admin session cookie is restricted to the Admin Studio origin.",
      };
    }
    if (!hasValidCsrfProof(request)) {
      return { ok: false, status: 403, message: "CSRF verification failed." };
    }
  }

  let payload: JwtPayload;
  try {
    payload = request.server.jwt.verify<JwtPayload>(extracted.token);
  } catch {
    return { ok: false, status: 401, message: "Invalid or expired session." };
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, status: 401, message: "Invalid session payload." };
  }
  if (!payload.sub || payload.storeSlug !== brandConfig.storeSlug) {
    return { ok: false, status: 401, message: "Invalid session store." };
  }
  // Enforce audience isolation: customer tokens cannot authenticate admin routes
  if (audience === "admin" && payload.aud !== "admin") {
    return { ok: false, status: 401, message: "Admin session required." };
  }

  const db = getDb();
  if (!db) {
    return { ok: false, status: 401, message: "Authentication unavailable." };
  }

  const user = await db.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      email: true,
      role: true,
      storeSlug: true,
      isActive: true,
      tokenVersion: true,
    },
  });

  if (
    !user ||
    !user.isActive ||
    user.storeSlug !== brandConfig.storeSlug ||
    typeof payload.tv !== "number" ||
    user.tokenVersion !== payload.tv
  ) {
    return { ok: false, status: 401, message: "Session has been revoked." };
  }

  // Always trust the current DB role rather than a stale token claim
  request.user = {
    sub: user.id,
    email: user.email,
    role: user.role,
    storeSlug: user.storeSlug,
    tv: user.tokenVersion,
    aud: payload.aud ?? audience,
  };
  return { ok: true };
}

export async function tryOptionalAuth(
  request: FastifyRequest,
  audience?: SessionAudience
): Promise<JwtPayload | null> {
  const scopes: SessionAudience[] = audience ? [audience] : ["admin", "customer"];
  for (const scope of scopes) {
    const res = await verifyAndHydrateSession(request, scope);
    if (res.ok) return request.user;
  }
  return null;
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const requestedScope: SessionAudience =
    request.headers["x-session-scope"] === "admin" ? "admin" : "customer";
  const res = await verifyAndHydrateSession(request, requestedScope);
  if (!res.ok) {
    return reply.status(res.status).send({ message: res.message });
  }
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  const res = await verifyAndHydrateSession(request, "admin");
  if (!res.ok) {
    return reply
      .status(res.status)
      .send({ message: res.status === 403 ? res.message : "Admin authentication required." });
  }

  if (request.user.role !== "OWNER" && request.user.role !== "STAFF") {
    return reply.status(403).send({ message: "Merchant staff privileges required." });
  }
}

export async function requireOwner(request: FastifyRequest, reply: FastifyReply) {
  const res = await verifyAndHydrateSession(request, "admin");
  if (!res.ok) {
    return reply
      .status(res.status)
      .send({ message: res.status === 403 ? res.message : "Owner authentication required." });
  }

  if (request.user.role !== "OWNER") {
    return reply.status(403).send({ message: "Store owner privileges required." });
  }
}
