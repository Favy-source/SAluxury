import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { UserRole } from "@saluxury/types";
import { brandConfig } from "@saluxury/brand-config";
import { env } from "../env";
import { getDb } from "../db";

const TRACKING_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

// Derive a domain-separated signing key for guest order tracking tokens
// so tracking signatures never directly reuse the JWT signing secret.
function deriveOrderTrackingKey(): Buffer {
  return crypto
    .createHmac("sha256", env.jwtSecret)
    .update(`saluxury:domain:order-tracking:v2:${brandConfig.storeSlug}`)
    .digest();
}

/**
 * Generates a cryptographically strong random token (default 128 bits = 32 hex chars).
 */
export function generateSecureToken(bytes = 16): string {
  return crypto.randomBytes(bytes).toString("hex");
}

/**
 * Hashes a high-entropy token with SHA-256 before storing or looking up in the database.
 */
export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw.trim()).digest("hex");
}

/**
 * Constant-time string comparison that safely handles mismatched lengths without throwing.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Escapes untrusted text before interpolating into HTML email templates.
 */
export function escapeHtml(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Redacts sensitive query parameters (tracking tokens, emails, payment refs) before logging URLs.
 */
export function redactUrlForLogs(rawUrl: string | undefined): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl, "http://localhost");
    for (const key of ["t", "email", "token", "reference", "session_id", "invite"]) {
      if (parsed.searchParams.has(key)) {
        parsed.searchParams.set(key, "[REDACTED]");
      }
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return rawUrl.split("?")[0] ?? "";
  }
}

/**
 * Signs a time-bounded (30-day) HMAC-SHA256 guest order-tracking token bound to
 * (orderNumber, customerEmail, exp) using a domain-separated key.
 * Format: `<expUnixHex>.<hmacHex>`
 */
export function signOrderTrackingToken(
  orderNumber: string,
  customerEmail: string,
  ttlSeconds = TRACKING_TOKEN_TTL_SEC
): string {
  const normalizedEmail = customerEmail.trim().toLowerCase();
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const expHex = exp.toString(16);
  const sig = crypto
    .createHmac("sha256", deriveOrderTrackingKey())
    .update(`${orderNumber}:${normalizedEmail}:${expHex}`)
    .digest("hex");
  return `${expHex}.${sig}`;
}

export function verifyOrderTrackingToken(
  token: string,
  orderNumber: string,
  customerEmail: string,
  nowUnixSec = Math.floor(Date.now() / 1000)
): boolean {
  if (!token) return false;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return false;
  const [expHex, providedSig] = parts;
  if (!expHex || !providedSig) return false;

  const exp = Number.parseInt(expHex, 16);
  if (!Number.isFinite(exp) || exp < nowUnixSec) {
    return false;
  }

  const normalizedEmail = customerEmail.trim().toLowerCase();
  const expectedSig = crypto
    .createHmac("sha256", deriveOrderTrackingKey())
    .update(`${orderNumber}:${normalizedEmail}:${expHex}`)
    .digest("hex");
  return safeEqual(providedSig, expectedSig);
}

/**
 * Writes an immutable audit trail record for sensitive merchant/owner actions.
 */
export async function writeAuditLog(params: {
  actorId: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const db = getDb();
  if (!db) return;
  try {
    await db.auditLog.create({
      data: {
        storeSlug: brandConfig.storeSlug,
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        actorRole: params.actorRole,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        metadata: (params.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Failed to persist audit entry:", err);
  }
}
