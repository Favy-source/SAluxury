import type { FastifyInstance } from "fastify";
import { brandConfig } from "@saluxury/brand-config";
import {
  AuthResponseSchema,
  AuthStatusSchema,
  AuthUserSchema,
  BootstrapOwnerInputSchema,
  LoginInputSchema,
  RegisterCustomerInputSchema,
} from "@saluxury/types";
import { getDb } from "../db";
import { hashPassword, verifyPassword } from "../utils/password";
import { requireAuth } from "../plugins/auth";
import { errorResponses } from "../utils/http";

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
        const ownerCount = await db.user.count({
          where: { storeSlug: brandConfig.storeSlug, role: "OWNER" },
        });
        return { hasOwner: ownerCount > 0, databaseConfigured: true };
      } catch {
        return { hasOwner: false, databaseConfigured: false };
      }
    }
  );

  app.post(
    "/api/v1/auth/bootstrap-owner",
    {
      schema: {
        tags: ["Auth"],
        summary: "One-time setup to create the store OWNER account",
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

      const existingOwner = await db.user.findFirst({
        where: { storeSlug: brandConfig.storeSlug, role: "OWNER" },
      });
      if (existingOwner) {
        return reply.status(409).send({
          message: "Store owner already exists. Please sign in instead.",
        });
      }

      const body = BootstrapOwnerInputSchema.parse(request.body);
      const user = await db.user.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          email: body.email.toLowerCase(),
          passwordHash: hashPassword(body.password),
          fullName: body.fullName,
          phone: body.phone ?? null,
          role: "OWNER",
        },
      });

      const token = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
        },
        { expiresIn: "7d" }
      );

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

      const existing = await db.user.findUnique({
        where: {
          storeSlug_email: {
            storeSlug: brandConfig.storeSlug,
            email: normalizedEmail,
          },
        },
      });

      if (existing) {
        return reply.status(409).send({
          message: "An account with this email already exists. Please sign in.",
        });
      }

      const user = await db.user.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          email: normalizedEmail,
          passwordHash: hashPassword(body.password),
          fullName: `${body.firstName.trim()} ${body.lastName.trim()}`.trim(),
          phone: body.phone?.trim() || null,
          role: "CUSTOMER",
        },
      });

      const token = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
        },
        { expiresIn: "30d" }
      );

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
      const identifier = body.email.trim().toLowerCase();

      const user = await db.user.findFirst({
        where: {
          storeSlug: brandConfig.storeSlug,
          OR: [{ email: identifier }, { phone: body.email.trim() }],
        },
      });

      if (!user || !verifyPassword(body.password, user.passwordHash)) {
        return reply.status(401).send({ message: "Invalid email/phone or password." });
      }

      const token = app.jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          storeSlug: user.storeSlug,
        },
        { expiresIn: user.role === "CUSTOMER" ? "30d" : "7d" }
      );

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

      if (!user) {
        return reply.status(404).send({ message: "User not found." });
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
}
