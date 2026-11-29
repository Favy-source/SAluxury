import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import {
  AcceptInviteInputSchema,
  AuthResponseSchema,
  AuthStatusSchema,
  AuthUserSchema,
  BootstrapOwnerInputSchema,
  ForgotPasswordInputSchema,
  LoginInputSchema,
  RegisterCustomerInputSchema,
  ResetPasswordInputSchema,
} from "@saluxury/types";
import { getDb } from "../db";
import { env } from "../env";
import {
  clearSessionCookie,
  hasValidCsrfProof,
  requireAuth,
  setSessionCookie,
  tryOptionalAuth,
  type SessionAudience,
} from "../plugins/auth";
import { hashPassword, verifyPassword } from "../utils/password";
import { errorResponses } from "../utils/http";
import {
  generateSecureToken,
  hashToken,
  normalizePhone,
  safeEqual,
  writeAuditLog,
} from "../utils/security";
import { sendPasswordResetEmail } from "../services/email";

// Precomputed dummy scrypt hash used when a login email/phone is not found,
// preventing user-enumeration timing side channels.
const DUMMY_PASSWORD_HASH = hashPassword("saluxury-dummy-constant-time-sentinel");

const SEVEN_DAYS_SEC = 7 * 24 * 60 * 60;
const THIRTY_DAYS_SEC = 30 * 24 * 60 * 60;

export async function registerAuthRoutes(app: FastifyInstance) {
  app.get(
    "/api/v1/auth/status",
    {
      schema: {
        tags: ["Auth"],
        summary: "Check whether an owner admin account exists and DB is configured",
        response: { 200: AuthStatusSchema },
      },
    },
    async () => {
      const db = getDb();
      if (!db) {
        return { hasOwner: false, databaseConfigured: false };
      }
      try {
        const owner = await db.user.findFirst({
          where: { storeSlug: brandConfig.storeSlug, role: "OWNER", isActive: true },
          select: { id: true },
        });
        return { hasOwner: Boolean(owner), databaseConfigured: true };
      } catch {
        return { hasOwner: false, databaseConfigured: false };
      }
    }
  );

  app.post(
    "/api/v1/auth/bootstrap-owner",
    {
      config: {
        rateLimit: { max: 5, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Auth"],
        summary: "One-time setup to create the store OWNER account (requires strong SETUP_TOKEN)",
        body: BootstrapOwnerInputSchema,
        response: { 201: AuthResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) {
        return reply.status(503).send({
          message: "Cloud PostgreSQL DATABASE_URL is not configured yet in .env.",
        });
      }

      if (!env.setupToken || env.setupToken.length < 24) {
        return reply.status(403).send({
          message:
            "Owner bootstrap is disabled. Set a 24+ character SETUP_TOKEN in your environment for initial store setup.",
        });
      }

      const body = BootstrapOwnerInputSchema.parse(request.body);
      if (!safeEqual(body.setupToken, env.setupToken)) {
        return reply.status(403).send({
          message: "Invalid setup token.",
        });
      }

      const normalizedEmail = body.email.trim().toLowerCase();
      const normalizedPhone = normalizePhone(body.phone);

      // Atomic creation protected by a transaction-scoped PostgreSQL advisory lock
      const result = await db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`bootstrap-owner:${brandConfig.storeSlug}`}))`;

        const existingOwner = await tx.user.findFirst({
          where: { storeSlug: brandConfig.storeSlug, role: "OWNER" },
          select: { id: true },
        });
        if (existingOwner) {
          return { conflict: "owner" as const };
        }

        if (normalizedPhone) {
          const phoneTaken = await tx.user.findFirst({
            where: { storeSlug: brandConfig.storeSlug, phone: normalizedPhone },
            select: { id: true },
          });
          if (phoneTaken) {
            return { conflict: "phone" as const };
          }
        }

        const created = await tx.user.create({
          data: {
            storeSlug: brandConfig.storeSlug,
            email: normalizedEmail,
            passwordHash: hashPassword(body.password),
            fullName: body.fullName.trim(),
            phone: normalizedPhone,
            role: "OWNER",
          },
        });
        return { conflict: null, user: created };
      });

      if (result.conflict === "owner") {
        return reply.status(409).send({
          message: "Store owner already exists. Please sign in instead.",
        });
      }
      if (result.conflict === "phone") {
        return reply.status(409).send({
          message: "Unable to create owner account with these details.",
        });
      }

      const { user } = result;
      void writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "OWNER_BOOTSTRAPPED",
        targetType: "User",
        targetId: user.id,
      });

      const token = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
          tv: user.tokenVersion,
          aud: "admin",
        },
        { expiresIn: "7d" }
      );
      setSessionCookie(reply, token, SEVEN_DAYS_SEC, "admin");

      return reply.status(201).send({
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          role: user.role,
        },
      });
    }
  );

  app.post(
    "/api/v1/auth/register",
    {
      config: {
        rateLimit: { max: 10, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Auth"],
        summary: "Register a new customer account (Web & Mobile)",
        body: RegisterCustomerInputSchema,
        response: { 201: AuthResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) {
        return reply.status(503).send({
          message: "Cloud PostgreSQL DATABASE_URL is not configured.",
        });
      }

      const body = RegisterCustomerInputSchema.parse(request.body);
      const normalizedEmail = body.email.trim().toLowerCase();
      const normalizedPhone = normalizePhone(body.phone);
      const conflictMessage =
        "Unable to create account with these details. Please sign in or reset your password.";

      let user;
      try {
        user = await db.user.create({
          data: {
            storeSlug: brandConfig.storeSlug,
            email: normalizedEmail,
            passwordHash: hashPassword(body.password),
            fullName: `${body.firstName.trim()} ${body.lastName.trim()}`.trim(),
            phone: normalizedPhone,
            role: "CUSTOMER",
          },
        });
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === "P2002") {
          return reply.status(409).send({ message: conflictMessage });
        }
        throw err;
      }

      const token = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
          tv: user.tokenVersion,
          aud: "customer",
        },
        { expiresIn: "30d" }
      );
      setSessionCookie(reply, token, THIRTY_DAYS_SEC, "customer");

      return reply.status(201).send({
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          role: user.role,
        },
      });
    }
  );

  app.post(
    "/api/v1/auth/login",
    {
      config: {
        rateLimit: { max: 10, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Auth"],
        summary: "Authenticate by email or WhatsApp phone number",
        body: LoginInputSchema,
        response: { 200: AuthResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) {
        return reply.status(503).send({
          message: "Cloud PostgreSQL DATABASE_URL is not configured yet in .env.",
        });
      }

      const body = LoginInputSchema.parse(request.body);
      const rawIdentifier = body.email.trim();
      const audience: SessionAudience =
        body.audience === "admin" || request.headers["x-session-scope"] === "admin"
          ? "admin"
          : "customer";

      // Strictly disambiguate email vs phone so a crafted phone string can never shadow an email login.
      // For phone login, check canonical normalized format first, then fall back to raw legacy format.
      const normalizedPhoneLogin = rawIdentifier.includes("@")
        ? null
        : normalizePhone(rawIdentifier);
      let user = rawIdentifier.includes("@")
        ? await db.user.findUnique({
            where: {
              storeSlug_email: {
                storeSlug: brandConfig.storeSlug,
                email: rawIdentifier.toLowerCase(),
              },
            },
          })
        : normalizedPhoneLogin
          ? await db.user.findUnique({
              where: {
                storeSlug_phone: {
                  storeSlug: brandConfig.storeSlug,
                  phone: normalizedPhoneLogin,
                },
              },
            })
          : null;

      if (!user && !rawIdentifier.includes("@") && rawIdentifier !== normalizedPhoneLogin) {
        user = await db.user.findUnique({
          where: {
            storeSlug_phone: {
              storeSlug: brandConfig.storeSlug,
              phone: rawIdentifier,
            },
          },
        });
      }

      // Always execute scrypt verification to eliminate email-enumeration timing leaks.
      const passwordOk = verifyPassword(
        body.password,
        user ? user.passwordHash : DUMMY_PASSWORD_HASH
      );

      if (!user || !user.isActive || !passwordOk) {
        return reply.status(401).send({ message: "Invalid email/phone or password." });
      }

      if (audience === "admin" && user.role !== "OWNER" && user.role !== "STAFF") {
        return reply
          .status(403)
          .send({ message: "This account does not have Merchant Studio permissions." });
      }

      const isAdminSession = audience === "admin";
      const token = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
          tv: user.tokenVersion,
          aud: audience,
        },
        { expiresIn: isAdminSession ? "7d" : "30d" }
      );
      setSessionCookie(reply, token, isAdminSession ? SEVEN_DAYS_SEC : THIRTY_DAYS_SEC, audience);

      return {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          role: user.role,
        },
      };
    }
  );

  app.post(
    "/api/v1/auth/logout",
    {
      schema: {
        tags: ["Auth"],
        summary: "Sign out current scoped session (optionally revoking all devices)",
        body: z
          .object({
            allDevices: z.boolean().optional(),
            audience: z.enum(["customer", "admin"]).optional(),
          })
          .optional(),
        response: { 200: z.object({ message: z.string() }), ...errorResponses },
      },
    },
    async (request, reply) => {
      if (!request.headers.authorization && !hasValidCsrfProof(request)) {
        return reply.status(403).send({ message: "CSRF verification failed." });
      }

      const body = (request.body ?? {}) as {
        allDevices?: boolean;
        audience?: SessionAudience;
      };
      const audience: SessionAudience =
        body.audience === "admin" || request.headers["x-session-scope"] === "admin"
          ? "admin"
          : "customer";

      if (body.allDevices) {
        const session = await tryOptionalAuth(request, audience);
        const db = getDb();
        if (session && db) {
          await db.user.update({
            where: { id: session.sub },
            data: { tokenVersion: { increment: 1 } },
          });
        }
      }
      clearSessionCookie(reply, audience);
      return { message: "Signed out successfully." };
    }
  );

  app.get(
    "/api/v1/auth/me",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Auth"],
        summary: "Fetch current authenticated user profile",
        response: { 200: AuthUserSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) {
        return reply.status(503).send({ message: "Database not configured." });
      }

      const user = await db.user.findUnique({
        where: { id: request.user.sub },
      });

      if (!user || !user.isActive) {
        return reply.status(401).send({ message: "Session is no longer valid." });
      }

      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
      };
    }
  );

  // Accept Staff Invitation (128-bit hashed single-use token, issues admin session)
  app.post(
    "/api/v1/auth/accept-invite",
    {
      config: {
        rateLimit: { max: 10, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Auth"],
        summary: "Accept a Merchant Admin Studio staff invitation code",
        body: AcceptInviteInputSchema,
        response: { 201: AuthResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = AcceptInviteInputSchema.parse(request.body);
      const tokenHash = hashToken(body.token);

      const invite = await db.staffInvitation.findUnique({ where: { token: tokenHash } });
      if (!invite || invite.storeSlug !== brandConfig.storeSlug) {
        return reply.status(404).send({ message: "Invalid invitation code." });
      }
      if (invite.acceptedAt) {
        return reply.status(409).send({ message: "This invitation has already been used." });
      }
      if (invite.expiresAt < new Date()) {
        return reply.status(400).send({ message: "This invitation has expired." });
      }

      const existing = await db.user.findUnique({
        where: {
          storeSlug_email: { storeSlug: brandConfig.storeSlug, email: invite.email },
        },
      });
      if (existing) {
        return reply.status(409).send({
          message: "An account with this email already exists. Please sign in.",
        });
      }

      const outcome = await db.$transaction(async (tx) => {
        const claimed = await tx.staffInvitation.updateMany({
          where: {
            id: invite.id,
            acceptedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { acceptedAt: new Date() },
        });
        if (claimed.count !== 1) {
          return { conflict: true as const };
        }

        const created = await tx.user.create({
          data: {
            storeSlug: brandConfig.storeSlug,
            email: invite.email,
            passwordHash: hashPassword(body.password),
            fullName: body.fullName.trim(),
            role: invite.role,
          },
        });
        return { conflict: false as const, user: created };
      });

      if (outcome.conflict) {
        return reply.status(409).send({ message: "This invitation has already been used." });
      }

      const { user } = outcome;
      void writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "STAFF_INVITE_ACCEPTED",
        targetType: "StaffInvitation",
        targetId: invite.id,
      });

      const jwtToken = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
          tv: user.tokenVersion,
          aud: "admin",
        },
        { expiresIn: "7d" }
      );
      setSessionCookie(reply, jwtToken, SEVEN_DAYS_SEC, "admin");

      return reply.status(201).send({
        token: jwtToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          role: user.role,
        },
      });
    }
  );

  // Forgot Password (issues single active 128-bit hashed reset token, dispatches email async to prevent timing leaks)
  app.post(
    "/api/v1/auth/forgot-password",
    {
      config: {
        rateLimit: { max: 5, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Auth"],
        summary: "Request a password reset code by email",
        body: ForgotPasswordInputSchema,
        response: {
          200: z.object({ message: z.string() }),
          ...errorResponses,
        },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = ForgotPasswordInputSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const genericMessage =
        "If an account exists for that email, a password reset code has been sent.";

      const user = await db.user.findUnique({
        where: { storeSlug_email: { storeSlug: brandConfig.storeSlug, email } },
      });

      if (!user || !user.isActive) {
        // Perform equivalent local work so response time doesn't trivially reveal account existence
        hashToken(generateSecureToken(16));
        return { message: genericMessage };
      }

      const rawResetCode = generateSecureToken(16);
      const tokenHash = hashToken(rawResetCode);

      await db.$transaction([
        db.passwordResetToken.deleteMany({
          where: { userId: user.id, usedAt: null },
        }),
        db.passwordResetToken.create({
          data: {
            userId: user.id,
            token: tokenHash,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        }),
      ]);

      // Send asynchronously so SMTP/HTTP latency does not create a timing oracle
      void sendPasswordResetEmail({ email: user.email, token: rawResetCode });

      return { message: genericMessage };
    }
  );

  // Reset Password using email + 128-bit code; increments tokenVersion to revoke all existing sessions
  app.post(
    "/api/v1/auth/reset-password",
    {
      config: {
        rateLimit: { max: 5, timeWindow: "15 minutes" },
      },
      schema: {
        tags: ["Auth"],
        summary: "Reset password using email and valid reset code",
        body: ResetPasswordInputSchema,
        response: { 200: z.object({ message: z.string() }), ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = ResetPasswordInputSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const tokenHash = hashToken(body.token);

      const user = await db.user.findUnique({
        where: { storeSlug_email: { storeSlug: brandConfig.storeSlug, email } },
        select: { id: true, isActive: true },
      });
      if (!user || !user.isActive) {
        return reply.status(400).send({ message: "Reset code is invalid or has expired." });
      }

      const record = await db.passwordResetToken.findUnique({ where: { token: tokenHash } });
      if (
        !record ||
        record.userId !== user.id ||
        record.usedAt ||
        record.expiresAt < new Date()
      ) {
        return reply.status(400).send({ message: "Reset code is invalid or has expired." });
      }

      const updated = await db.$transaction(async (tx) => {
        const claimed = await tx.passwordResetToken.updateMany({
          where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
          data: { usedAt: new Date() },
        });
        if (claimed.count !== 1) return false;

        await tx.user.update({
          where: { id: user.id },
          data: {
            passwordHash: hashPassword(body.newPassword),
            tokenVersion: { increment: 1 },
          },
        });
        await tx.passwordResetToken.deleteMany({
          where: { userId: user.id, id: { not: record.id } },
        });
        return true;
      });

      if (!updated) {
        return reply.status(400).send({ message: "Reset code is invalid or has expired." });
      }

      clearSessionCookie(reply, "customer");
      clearSessionCookie(reply, "admin");
      return { message: "Password updated successfully. You may now sign in." };
    }
  );
}
