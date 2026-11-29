import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import {
  AdminOrderSummarySchema,
  AdminOverviewSchema,
  AuthUserSchema,
  CategorySchema,
  CollectionSchema,
  OrderStatusSchema,
  ProductSchema,
  PromoCodeSchema,
  ShippingZoneSchema,
  StaffInvitationSchema,
  StaffInviteInputSchema,
  StoreConfigSchema,
  StorefrontSectionSchema,
  UpdateStoreConfigInputSchema,
  UploadMediaResponseSchema,
  UpsertCategoryInputSchema,
  UpsertCollectionInputSchema,
  UpsertProductInputSchema,
  UpsertPromoCodeInputSchema,
  UpsertShippingZoneInputSchema,
  UpsertStorefrontSectionInputSchema,
} from "@saluxury/types";
import { getDb } from "../db";
import { requireAdmin, requireOwner } from "../plugins/auth";
import { storeUploadedImage } from "../services/storage";
import { sendOrderStatusEmail, sendStaffInviteEmail } from "../services/email";
import { slugify } from "../utils/slug";
import { errorResponses } from "../utils/http";
import { generateSecureToken, hashToken, writeAuditLog } from "../utils/security";
import {
  expireStalePendingOrders,
  markOrderPaidAtomically,
  releasePromoSlot,
} from "./checkout";

function serializeProduct(p: {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  fabricType: string | null;
  fabricAndCare: string | null;
  fitAndSizing: string | null;
  badge: string | null;
  metaDescription: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  featured: boolean;
  categoryId: string | null;
  createdAt: Date;
  updatedAt: Date;
  category: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    parentId: string | null;
    sortOrder: number;
  } | null;
  colorways: Array<{
    id: string;
    name: string;
    slug: string;
    hexCode: string;
    swatchImageUrl: string | null;
    sortOrder: number;
    media: Array<{ id: string; url: string; altText: string | null; sortOrder: number }>;
    variants: Array<{
      id: string;
      sku: string;
      size: string;
      priceMinor: number;
      compareAtMinor: number | null;
      stockQty: number;
    }>;
  }>;
}) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    subtitle: p.subtitle,
    description: p.description,
    fabricType: p.fabricType,
    fabricAndCare: p.fabricAndCare,
    fitAndSizing: p.fitAndSizing,
    badge: p.badge,
    metaDescription: p.metaDescription,
    status: p.status,
    featured: p.featured,
    categoryId: p.categoryId,
    category: p.category,
    colorways: p.colorways,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function serializeSection(s: {
  id: string;
  type: "HERO" | "CATEGORY_GRID" | "EDITORIAL_SPLIT" | "FEATURED_PRODUCTS" | "LOOKBOOK_STRIP";
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  secondaryCtaLabel: string | null;
  secondaryCtaHref: string | null;
  textTheme: string;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  sortOrder: number;
  isActive: boolean;
}) {
  return {
    id: s.id,
    type: s.type,
    eyebrow: s.eyebrow,
    title: s.title,
    subtitle: s.subtitle,
    ctaLabel: s.ctaLabel,
    ctaHref: s.ctaHref,
    secondaryCtaLabel: s.secondaryCtaLabel,
    secondaryCtaHref: s.secondaryCtaHref,
    textTheme: s.textTheme,
    desktopImageUrl: s.desktopImageUrl,
    mobileImageUrl: s.mobileImageUrl,
    startsAt: s.startsAt ? s.startsAt.toISOString() : null,
    endsAt: s.endsAt ? s.endsAt.toISOString() : null,
    sortOrder: s.sortOrder,
    isActive: s.isActive,
  };
}

export async function registerAdminRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------------------------
  // Overview KPIs (100% live from Supabase Postgres)
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/overview",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Studio"],
        summary: "Live merchant dashboard KPIs, recent orders, and low stock SKUs",
        response: { 200: AdminOverviewSchema, ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const [
        publishedProducts,
        draftProducts,
        archivedProducts,
        categories,
        shippingZones,
        orders,
        lowStockRaw,
      ] = await Promise.all([
        db.product.count({ where: { storeSlug: brandConfig.storeSlug, status: "PUBLISHED" } }),
        db.product.count({ where: { storeSlug: brandConfig.storeSlug, status: "DRAFT" } }),
        db.product.count({ where: { storeSlug: brandConfig.storeSlug, status: "ARCHIVED" } }),
        db.category.count({ where: { storeSlug: brandConfig.storeSlug } }),
        db.shippingZone.count({ where: { storeSlug: brandConfig.storeSlug } }),
        db.order.findMany({
          where: { storeSlug: brandConfig.storeSlug },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        db.variant.findMany({
          where: {
            stockQty: { lte: 2 },
            colorway: { product: { storeSlug: brandConfig.storeSlug } },
          },
          include: {
            colorway: {
              include: {
                product: true,
                media: { orderBy: { sortOrder: "asc" }, take: 1 },
              },
            },
          },
          orderBy: { stockQty: "asc" },
          take: 8,
        }),
      ]);

      const paidStatuses = new Set(["PAID", "PROCESSING", "DISPATCHED", "DELIVERED"]);
      const paidOrders = orders.filter((o) => paidStatuses.has(o.status));
      const revenueMinor = paidOrders.reduce((sum, o) => sum + o.totalMinor, 0);
      const averageOrderMinor =
        paidOrders.length > 0 ? Math.round(revenueMinor / paidOrders.length) : 0;
      const toFulfilCount = orders.filter(
        (o) => o.status === "PAID" || o.status === "PROCESSING"
      ).length;

      return {
        revenueMinor,
        ordersCount: orders.length,
        averageOrderMinor,
        toFulfilCount,
        publishedProducts,
        draftProducts,
        archivedProducts,
        categories,
        shippingZones,
        lowStockVariants: lowStockRaw.length,
        recentOrders: orders.slice(0, 6).map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          customerEmail: o.customerEmail,
          shippingZoneName: o.shippingZoneName,
          status: o.status,
          totalMinor: o.totalMinor,
          currency: o.currency,
          createdAt: o.createdAt.toISOString(),
        })),
        lowStockItems: lowStockRaw.map((v) => ({
          variantId: v.id,
          productId: v.colorway.product.id,
          productTitle: v.colorway.product.title,
          colorwayName: v.colorway.name,
          colorwayHex: v.colorway.hexCode,
          imageUrl: v.colorway.media[0]?.url ?? null,
          size: v.size,
          stockQty: v.stockQty,
        })),
      };
    }
  );

  // ---------------------------------------------------------------------------
  // Media Upload (Cloudflare R2 / S3 or Local Dev Fallback)
  // ---------------------------------------------------------------------------
  app.post(
    "/api/v1/admin/media/upload",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Studio"],
        summary: "Upload product or banner image",
        response: { 201: UploadMediaResponseSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const file = await request.file();
      if (!file) {
        return reply.status(400).send({ message: "No image file provided." });
      }
      const buffer = await file.toBuffer();
      try {
        const stored = await storeUploadedImage({
          buffer,
          mimetype: file.mimetype,
          originalName: file.filename,
        });
        return reply.status(201).send(stored);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed.";
        return reply.status(400).send({ message });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Categories & Collections CRUD
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/categories",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Categories"],
        response: { 200: z.object({ items: z.array(CategorySchema) }), ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const items = await db.category.findMany({
        where: { storeSlug: brandConfig.storeSlug },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
      return { items };
    }
  );

  app.post(
    "/api/v1/admin/categories",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Categories"],
        body: UpsertCategoryInputSchema,
        response: { 201: CategorySchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = UpsertCategoryInputSchema.parse(request.body);
      const created = await db.category.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          name: body.name,
          slug: slugify(body.slug || body.name),
          description: body.description ?? null,
          imageUrl: body.imageUrl || null,
          sortOrder: body.sortOrder,
          isVisible: body.isVisible,
        },
      });
      return reply.status(201).send(created);
    }
  );

  app.put(
    "/api/v1/admin/categories/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Categories"],
        params: z.object({ id: z.string() }),
        body: UpsertCategoryInputSchema,
        response: { 200: CategorySchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      const body = UpsertCategoryInputSchema.parse(request.body);
      return db.category.update({
        where: { id },
        data: {
          name: body.name,
          slug: slugify(body.slug || body.name),
          description: body.description ?? null,
          imageUrl: body.imageUrl || null,
          sortOrder: body.sortOrder,
          isVisible: body.isVisible,
        },
      });
    }
  );

  app.delete(
    "/api/v1/admin/categories/:id",
    {
      preHandler: [requireAdmin],
      schema: { tags: ["Admin Categories"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      await db.category.delete({ where: { id } });
      return reply.status(204).send();
    }
  );

  app.get(
    "/api/v1/admin/collections",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Collections"],
        response: { 200: z.object({ items: z.array(CollectionSchema) }), ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const items = await db.collection.findMany({
        where: { storeSlug: brandConfig.storeSlug },
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
        include: { _count: { select: { products: true } } },
      });
      return {
        items: items.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          description: c.description,
          imageUrl: c.imageUrl,
          sortOrder: c.sortOrder,
          productCount: c._count.products,
        })),
      };
    }
  );

  app.post(
    "/api/v1/admin/collections",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Collections"],
        body: UpsertCollectionInputSchema,
        response: { 201: CollectionSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = UpsertCollectionInputSchema.parse(request.body);
      const created = await db.collection.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          title: body.title,
          slug: slugify(body.slug || body.title),
          description: body.description ?? null,
          imageUrl: body.imageUrl || null,
          sortOrder: body.sortOrder,
          isVisible: body.isVisible,
        },
      });
      return reply.status(201).send({ ...created, productCount: 0 });
    }
  );

  app.delete(
    "/api/v1/admin/collections/:id",
    {
      preHandler: [requireAdmin],
      schema: { tags: ["Admin Collections"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      await db.collection.delete({ where: { id } });
      return reply.status(204).send();
    }
  );

  // ---------------------------------------------------------------------------
  // Products CRUD
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/products",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Products"],
        querystring: z.object({
          status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
        }),
        response: {
          200: z.object({ items: z.array(ProductSchema), total: z.number().int() }),
          ...errorResponses,
        },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { status } = request.query as { status?: "DRAFT" | "PUBLISHED" | "ARCHIVED" };
      const products = await db.product.findMany({
        where: {
          storeSlug: brandConfig.storeSlug,
          ...(status ? { status } : {}),
        },
        include: {
          category: true,
          colorways: {
            orderBy: { sortOrder: "asc" },
            include: {
              media: { orderBy: { sortOrder: "asc" } },
              variants: { orderBy: { size: "asc" } },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      const items = products.map(serializeProduct);
      return { items, total: items.length };
    }
  );

  app.get(
    "/api/v1/admin/products/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Products"],
        params: z.object({ id: z.string() }),
        response: { 200: ProductSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      const product = await db.product.findUnique({
        where: { id },
        include: {
          category: true,
          colorways: {
            orderBy: { sortOrder: "asc" },
            include: {
              media: { orderBy: { sortOrder: "asc" } },
              variants: true,
            },
          },
        },
      });

      if (!product) return reply.status(404).send({ message: "Product not found." });
      return serializeProduct(product);
    }
  );

  app.post(
    "/api/v1/admin/products",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Products"],
        body: UpsertProductInputSchema,
        response: { 201: ProductSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = UpsertProductInputSchema.parse(request.body);
      const baseSlug = slugify(body.slug || body.title);
      const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

      const created = await db.product.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          slug: body.slug ? baseSlug : uniqueSlug,
          title: body.title,
          subtitle: body.subtitle ?? null,
          description: body.description,
          fabricType: body.fabricType ?? null,
          fabricAndCare: body.fabricAndCare ?? null,
          fitAndSizing: body.fitAndSizing ?? null,
          badge: body.badge ?? null,
          metaDescription: body.metaDescription ?? null,
          status: body.status,
          featured: body.featured,
          categoryId: body.categoryId || null,
          colorways: {
            create: body.colorways.map((cw, cwIdx) => ({
              name: cw.name,
              slug: slugify(cw.slug || cw.name) || `color-${cwIdx + 1}`,
              hexCode: cw.hexCode,
              swatchImageUrl: cw.swatchImageUrl || null,
              sortOrder: cw.sortOrder ?? cwIdx,
              media: {
                create: cw.media.map((m, mIdx) => ({
                  url: m.url,
                  altText: m.altText ?? `${body.title} - ${cw.name}`,
                  sortOrder: m.sortOrder ?? mIdx,
                })),
              },
              variants: {
                create: cw.variants.map((v) => ({
                  sku: v.sku.trim().toUpperCase(),
                  size: v.size.trim(),
                  priceMinor: v.priceMinor,
                  compareAtMinor: v.compareAtMinor ?? null,
                  stockQty: v.stockQty,
                })),
              },
            })),
          },
        },
        include: {
          category: true,
          colorways: {
            orderBy: { sortOrder: "asc" },
            include: {
              media: { orderBy: { sortOrder: "asc" } },
              variants: true,
            },
          },
        },
      });

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "PRODUCT_CREATED",
        targetType: "Product",
        targetId: created.id,
        metadata: {
          title: created.title,
          status: created.status,
          pricesMinor: created.colorways.flatMap((c) => c.variants.map((v) => v.priceMinor)),
        },
      });

      return reply.status(201).send(serializeProduct(created));
    }
  );

  app.put(
    "/api/v1/admin/products/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Products"],
        params: z.object({ id: z.string() }),
        body: UpsertProductInputSchema,
        response: { 200: ProductSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      const body = UpsertProductInputSchema.parse(request.body);

      const updated = await db.$transaction(async (tx) => {
        await tx.colorway.deleteMany({ where: { productId: id } });

        return tx.product.update({
          where: { id },
          data: {
            ...(body.slug ? { slug: slugify(body.slug) } : {}),
            title: body.title,
            subtitle: body.subtitle ?? null,
            description: body.description,
            fabricType: body.fabricType ?? null,
            fabricAndCare: body.fabricAndCare ?? null,
            fitAndSizing: body.fitAndSizing ?? null,
            badge: body.badge ?? null,
            metaDescription: body.metaDescription ?? null,
            status: body.status,
            featured: body.featured,
            categoryId: body.categoryId || null,
            colorways: {
              create: body.colorways.map((cw, cwIdx) => ({
                name: cw.name,
                slug: slugify(cw.slug || cw.name) || `color-${cwIdx + 1}`,
                hexCode: cw.hexCode,
                swatchImageUrl: cw.swatchImageUrl || null,
                sortOrder: cw.sortOrder ?? cwIdx,
                media: {
                  create: cw.media.map((m, mIdx) => ({
                    url: m.url,
                    altText: m.altText ?? `${body.title} - ${cw.name}`,
                    sortOrder: m.sortOrder ?? mIdx,
                  })),
                },
                variants: {
                  create: cw.variants.map((v) => ({
                    sku: v.sku.trim().toUpperCase(),
                    size: v.size.trim(),
                    priceMinor: v.priceMinor,
                    compareAtMinor: v.compareAtMinor ?? null,
                    stockQty: v.stockQty,
                  })),
                },
              })),
            },
          },
          include: {
            category: true,
            colorways: {
              orderBy: { sortOrder: "asc" },
              include: {
                media: { orderBy: { sortOrder: "asc" } },
                variants: true,
              },
            },
          },
        });
      });

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "PRODUCT_UPDATED",
        targetType: "Product",
        targetId: updated.id,
        metadata: {
          title: updated.title,
          status: updated.status,
          pricesMinor: updated.colorways.flatMap((c) => c.variants.map((v) => v.priceMinor)),
        },
      });

      return serializeProduct(updated);
    }
  );

  app.delete(
    "/api/v1/admin/products/:id",
    {
      preHandler: [requireAdmin],
      schema: { tags: ["Admin Products"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      const existing = await db.product.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug },
        select: { id: true, title: true },
      });
      if (!existing) {
        return reply.status(404).send({ message: "Product not found." });
      }
      await db.product.delete({ where: { id: existing.id } });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "PRODUCT_DELETED",
        targetType: "Product",
        targetId: existing.id,
        metadata: { title: existing.title },
      });
      return reply.status(204).send();
    }
  );

  // ---------------------------------------------------------------------------
  // Orders, Customers & Promo Codes
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/orders",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Orders"],
        response: { 200: z.object({ items: z.array(AdminOrderSummarySchema) }), ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const orders = await db.order.findMany({
        where: { storeSlug: brandConfig.storeSlug },
        orderBy: { createdAt: "desc" },
      });
      return {
        items: orders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          customerEmail: o.customerEmail,
          shippingZoneName: o.shippingZoneName,
          status: o.status,
          totalMinor: o.totalMinor,
          currency: o.currency,
          createdAt: o.createdAt.toISOString(),
        })),
      };
    }
  );

  app.put(
    "/api/v1/admin/orders/:id/status",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Orders"],
        params: z.object({ id: z.string() }),
        body: z.object({
          status: OrderStatusSchema,
          trackingNote: z.string().optional(),
        }),
        response: { 200: AdminOrderSummarySchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      const body = request.body as { status: z.infer<typeof OrderStatusSchema>; trackingNote?: string };

      const existing = await db.order.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug },
      });
      if (!existing) {
        return reply.status(404).send({ message: "Order not found." });
      }

      const ownerOnlyStatuses = new Set(["PAID", "CANCELLED", "REFUNDED"]);
      if (ownerOnlyStatuses.has(body.status) && body.status !== existing.status && request.user.role !== "OWNER") {
        return reply.status(403).send({
          message: "Only store owners can mark an order PAID, CANCELLED, or REFUNDED.",
        });
      }

      // Enforce strict fulfilment state machine: unpaid orders can NEVER jump to fulfilment
      const allowedTransitions: Record<string, string[]> = {
        PENDING_PAYMENT: ["PENDING_PAYMENT", "PAID", "CANCELLED"],
        PAID: ["PAID", "PROCESSING", "DISPATCHED", "DELIVERED", "CANCELLED", "REFUNDED"],
        PROCESSING: ["PROCESSING", "DISPATCHED", "DELIVERED", "CANCELLED", "REFUNDED"],
        DISPATCHED: ["DISPATCHED", "DELIVERED", "REFUNDED"],
        DELIVERED: ["DELIVERED", "REFUNDED"],
        CANCELLED: ["CANCELLED"],
        REFUNDED: ["REFUNDED"],
      };
      const validTargets = allowedTransitions[existing.status] ?? [];
      if (!validTargets.includes(body.status)) {
        return reply.status(400).send({
          message: `Cannot transition order from ${existing.status} to ${body.status}.`,
        });
      }

      let o = existing;
      let restocked = false;
      if (existing.status === "PENDING_PAYMENT" && body.status === "PAID") {
        const paid = await markOrderPaidAtomically(existing.id);
        if (!paid) return reply.status(404).send({ message: "Order not found." });
        o =
          body.trackingNote !== undefined
            ? await db.order.update({
                where: { id: existing.id },
                data: { trackingNote: body.trackingNote },
              })
            : paid;
      } else {
        // Atomic conditional status transition prevents a cancel-vs-webhook race
        const transitionResult = await db.$transaction(async (tx) => {
          const updatedCount = await tx.order.updateMany({
            where: {
              id: existing.id,
              storeSlug: brandConfig.storeSlug,
              status: existing.status,
            },
            data: {
              status: body.status,
              ...(body.trackingNote !== undefined ? { trackingNote: body.trackingNote } : {}),
            },
          });
          if (updatedCount.count !== 1) {
            return { conflict: true as const };
          }

          // When an OWNER cancels an already-paid/processing order, restore ONLY items whose
          // stock was actually deducted (preventing stock inflation on shortage orders).
          let didRestock = false;
          if (
            (existing.status === "PAID" || existing.status === "PROCESSING") &&
            body.status === "CANCELLED"
          ) {
            const items = await tx.orderItem.findMany({
              where: { orderId: existing.id, stockDeducted: true },
            });
            for (const item of items) {
              if (item.variantId) {
                await tx.variant.updateMany({
                  where: { id: item.variantId },
                  data: { stockQty: { increment: item.quantity } },
                });
                await tx.orderItem.update({
                  where: { id: item.id },
                  data: { stockDeducted: false },
                });
                didRestock = true;
              }
            }
          }

          const fresh = await tx.order.findUnique({ where: { id: existing.id } });
          return { conflict: false as const, order: fresh!, didRestock };
        });

        if (transitionResult.conflict) {
          return reply.status(409).send({
            message: "Order status changed concurrently. Please refresh and try again.",
          });
        }
        o = transitionResult.order;
        restocked = transitionResult.didRestock;

        if (
          existing.status === "PENDING_PAYMENT" &&
          body.status === "CANCELLED" &&
          existing.promoCodeUsed
        ) {
          await releasePromoSlot(existing.storeSlug, existing.promoCodeUsed);
        }
      }

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "ORDER_STATUS_UPDATED",
        targetType: "Order",
        targetId: o.id,
        metadata: {
          orderNumber: o.orderNumber,
          previousStatus: existing.status,
          newStatus: o.status,
          restocked,
          trackingNote: body.trackingNote ?? null,
        },
      });

      if (body.status === "DISPATCHED" || body.status === "DELIVERED" || body.status === "PROCESSING") {
        void sendOrderStatusEmail({
          email: o.customerEmail,
          customerName: o.customerName,
          orderNumber: o.orderNumber,
          status: o.status,
          trackingNote: o.trackingNote,
        });
      }

      return {
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        shippingZoneName: o.shippingZoneName,
        status: o.status,
        totalMinor: o.totalMinor,
        currency: o.currency,
        createdAt: o.createdAt.toISOString(),
      };
    }
  );

  app.get(
    "/api/v1/admin/customers",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Customers"],
        response: {
          200: z.object({
            items: z.array(
              z.object({
                id: z.string(),
                fullName: z.string(),
                email: z.string(),
                phone: z.string().nullable(),
                orderCount: z.number().int(),
                createdAt: z.string(),
              })
            ),
          }),
          ...errorResponses,
        },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const users = await db.user.findMany({
        where: { storeSlug: brandConfig.storeSlug, role: "CUSTOMER" },
        include: { _count: { select: { orders: true } } },
        orderBy: { createdAt: "desc" },
      });
      return {
        items: users.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          orderCount: u._count.orders,
          createdAt: u.createdAt.toISOString(),
        })),
      };
    }
  );

  app.get(
    "/api/v1/admin/promo-codes",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Promo Codes"],
        response: { 200: z.object({ items: z.array(PromoCodeSchema) }), ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const items = await db.promoCode.findMany({
        where: { storeSlug: brandConfig.storeSlug },
        orderBy: { createdAt: "desc" },
      });
      return {
        items: items.map((p) => ({
          id: p.id,
          code: p.code,
          type: p.type,
          value: p.value,
          minOrderMinor: p.minOrderMinor,
          maxUses: p.maxUses,
          usedCount: p.usedCount,
          expiresAt: p.expiresAt ? p.expiresAt.toISOString() : null,
          isActive: p.isActive,
        })),
      };
    }
  );

  app.post(
    "/api/v1/admin/promo-codes",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Promo Codes"],
        body: UpsertPromoCodeInputSchema,
        response: { 201: PromoCodeSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = UpsertPromoCodeInputSchema.parse(request.body);
      const created = await db.promoCode.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          code: body.code.trim().toUpperCase(),
          type: body.type,
          value: body.value,
          minOrderMinor: body.minOrderMinor ?? null,
          maxUses: body.maxUses ?? null,
          expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
          isActive: body.isActive,
        },
      });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "PROMO_CREATED",
        targetType: "PromoCode",
        targetId: created.id,
        metadata: { code: created.code, type: created.type, value: created.value, maxUses: created.maxUses },
      });
      return reply.status(201).send({
        id: created.id,
        code: created.code,
        type: created.type,
        value: created.value,
        minOrderMinor: created.minOrderMinor,
        maxUses: created.maxUses,
        usedCount: created.usedCount,
        expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
        isActive: created.isActive,
      });
    }
  );

  app.delete(
    "/api/v1/admin/promo-codes/:id",
    {
      preHandler: [requireOwner],
      schema: { tags: ["Admin Promo Codes"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      const existing = await db.promoCode.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug },
      });
      if (!existing) return reply.status(404).send({ message: "Promo code not found." });
      await db.promoCode.delete({ where: { id: existing.id } });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "PROMO_DELETED",
        targetType: "PromoCode",
        targetId: existing.id,
        metadata: { code: existing.code },
      });
      return reply.status(204).send();
    }
  );

  // ---------------------------------------------------------------------------
  // Storefront Visual CMS & Brand Settings
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/store-config",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin CMS"],
        response: { 200: StoreConfigSchema, ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const record = await db.storeConfig.upsert({
        where: { storeSlug: brandConfig.storeSlug },
        update: {},
        create: {
          storeSlug: brandConfig.storeSlug,
          brandName: brandConfig.name,
          tagline: brandConfig.tagline,
          announcementText: "Complimentary Lagos Delivery Over ₦150,000 · Concierge on WhatsApp",
          whatsappNumber: brandConfig.contact.whatsappNumber,
          supportEmail: brandConfig.contact.email,
          defaultCurrency: brandConfig.commerce.defaultCurrency,
          freeShippingThresholdMinor: brandConfig.commerce.freeShippingThresholdMinor,
          themePreset: brandConfig.theme.preset,
          accentHex: brandConfig.theme.palette.accent,
        },
        include: { sections: { orderBy: { sortOrder: "asc" } } },
      });

      return {
        storeSlug: record.storeSlug,
        brandName: record.brandName,
        tagline: record.tagline,
        logoUrl: record.logoUrl,
        announcementText: record.announcementText,
        whatsappNumber: record.whatsappNumber,
        supportEmail: record.supportEmail,
        defaultCurrency: (record.defaultCurrency as "NGN" | "USD" | "GBP") ?? "NGN",
        usdExchangeRate: record.usdExchangeRate,
        gbpExchangeRate: record.gbpExchangeRate,
        usdEnabled: record.usdEnabled,
        gbpEnabled: record.gbpEnabled,
        freeShippingThresholdMinor: record.freeShippingThresholdMinor,
        themePreset: record.themePreset,
        accentHex: record.accentHex,
        sections: record.sections.map(serializeSection),
      };
    }
  );

  app.put(
    "/api/v1/admin/store-config",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin CMS"],
        body: UpdateStoreConfigInputSchema,
        response: { 200: StoreConfigSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = UpdateStoreConfigInputSchema.parse(request.body);

      // Guard exchange rates against extreme values that could collapse international prices
      if (
        body.usdExchangeRate < 100 ||
        body.usdExchangeRate > 10000 ||
        body.gbpExchangeRate < 100 ||
        body.gbpExchangeRate > 15000
      ) {
        return reply.status(400).send({
          message: "Exchange rates must be within valid bounds (USD: 100-10000, GBP: 100-15000).",
        });
      }

      const existingConfig = await db.storeConfig.findUnique({
        where: { storeSlug: brandConfig.storeSlug },
      });

      const ownerRestrictedChanged = existingConfig
        ? body.defaultCurrency !== existingConfig.defaultCurrency ||
          body.usdExchangeRate !== existingConfig.usdExchangeRate ||
          body.gbpExchangeRate !== existingConfig.gbpExchangeRate ||
          body.usdEnabled !== existingConfig.usdEnabled ||
          body.gbpEnabled !== existingConfig.gbpEnabled ||
          body.freeShippingThresholdMinor !== existingConfig.freeShippingThresholdMinor ||
          (body.whatsappNumber ?? null) !== (existingConfig.whatsappNumber ?? null) ||
          (body.supportEmail || null) !== (existingConfig.supportEmail ?? null)
        : true;

      if (ownerRestrictedChanged && request.user.role !== "OWNER") {
        return reply.status(403).send({
          message:
            "Only store owners can modify currency, exchange rates, free-shipping thresholds, WhatsApp concierge, or support email.",
        });
      }

      const record = await db.storeConfig.upsert({
        where: { storeSlug: brandConfig.storeSlug },
        create: {
          storeSlug: brandConfig.storeSlug,
          brandName: body.brandName,
          tagline: body.tagline,
          logoUrl: body.logoUrl || null,
          announcementText: body.announcementText ?? null,
          whatsappNumber: body.whatsappNumber ?? null,
          supportEmail: body.supportEmail || null,
          defaultCurrency: body.defaultCurrency,
          usdExchangeRate: body.usdExchangeRate,
          gbpExchangeRate: body.gbpExchangeRate,
          usdEnabled: body.usdEnabled,
          gbpEnabled: body.gbpEnabled,
          freeShippingThresholdMinor: body.freeShippingThresholdMinor,
          themePreset: body.themePreset,
          accentHex: body.accentHex ?? null,
        },
        update: {
          brandName: body.brandName,
          tagline: body.tagline,
          logoUrl: body.logoUrl || null,
          announcementText: body.announcementText ?? null,
          ...(request.user.role === "OWNER"
            ? {
                whatsappNumber: body.whatsappNumber ?? null,
                supportEmail: body.supportEmail || null,
                defaultCurrency: body.defaultCurrency,
                usdExchangeRate: body.usdExchangeRate,
                gbpExchangeRate: body.gbpExchangeRate,
                usdEnabled: body.usdEnabled,
                gbpEnabled: body.gbpEnabled,
                freeShippingThresholdMinor: body.freeShippingThresholdMinor,
              }
            : {}),
          themePreset: body.themePreset,
          accentHex: body.accentHex ?? null,
        },
        include: { sections: { orderBy: { sortOrder: "asc" } } },
      });

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STORE_CONFIG_UPDATED",
        targetType: "StoreConfig",
        targetId: record.id,
        metadata: {
          ownerRestrictedChanged,
          announcementText: record.announcementText,
          logoUrl: record.logoUrl,
          usdExchangeRate: record.usdExchangeRate,
          gbpExchangeRate: record.gbpExchangeRate,
          whatsappNumber: record.whatsappNumber,
        },
      });

      return {
        storeSlug: record.storeSlug,
        brandName: record.brandName,
        tagline: record.tagline,
        logoUrl: record.logoUrl,
        announcementText: record.announcementText,
        whatsappNumber: record.whatsappNumber,
        supportEmail: record.supportEmail,
        defaultCurrency: (record.defaultCurrency as "NGN" | "USD" | "GBP") ?? "NGN",
        usdExchangeRate: record.usdExchangeRate,
        gbpExchangeRate: record.gbpExchangeRate,
        usdEnabled: record.usdEnabled,
        gbpEnabled: record.gbpEnabled,
        freeShippingThresholdMinor: record.freeShippingThresholdMinor,
        themePreset: record.themePreset,
        accentHex: record.accentHex,
        sections: record.sections.map(serializeSection),
      };
    }
  );

  app.post(
    "/api/v1/admin/store-config/sections",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin CMS"],
        body: UpsertStorefrontSectionInputSchema,
        response: { 201: StorefrontSectionSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const store = await db.storeConfig.upsert({
        where: { storeSlug: brandConfig.storeSlug },
        update: {},
        create: {
          storeSlug: brandConfig.storeSlug,
          brandName: brandConfig.name,
          tagline: brandConfig.tagline,
        },
      });

      const body = UpsertStorefrontSectionInputSchema.parse(request.body);
      const section = await db.storefrontSection.create({
        data: {
          storeId: store.id,
          type: body.type,
          eyebrow: body.eyebrow ?? null,
          title: body.title,
          subtitle: body.subtitle ?? null,
          ctaLabel: body.ctaLabel ?? null,
          ctaHref: body.ctaHref || null,
          secondaryCtaLabel: body.secondaryCtaLabel ?? null,
          secondaryCtaHref: body.secondaryCtaHref || null,
          textTheme: body.textTheme,
          desktopImageUrl: body.desktopImageUrl || null,
          mobileImageUrl: body.mobileImageUrl || null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
        },
      });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STOREFRONT_SECTION_CREATED",
        targetType: "StorefrontSection",
        targetId: section.id,
        metadata: {
          title: section.title,
          ctaHref: section.ctaHref,
          secondaryCtaHref: section.secondaryCtaHref,
        },
      });
      return reply.status(201).send(serializeSection(section));
    }
  );

  app.put(
    "/api/v1/admin/store-config/sections/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin CMS"],
        params: z.object({ id: z.string() }),
        body: UpsertStorefrontSectionInputSchema,
        response: { 200: StorefrontSectionSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      const body = UpsertStorefrontSectionInputSchema.parse(request.body);
      const updated = await db.storefrontSection.update({
        where: { id },
        data: {
          type: body.type,
          eyebrow: body.eyebrow ?? null,
          title: body.title,
          subtitle: body.subtitle ?? null,
          ctaLabel: body.ctaLabel ?? null,
          ctaHref: body.ctaHref || null,
          secondaryCtaLabel: body.secondaryCtaLabel ?? null,
          secondaryCtaHref: body.secondaryCtaHref || null,
          textTheme: body.textTheme,
          desktopImageUrl: body.desktopImageUrl || null,
          mobileImageUrl: body.mobileImageUrl || null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
        },
      });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STOREFRONT_SECTION_UPDATED",
        targetType: "StorefrontSection",
        targetId: updated.id,
        metadata: {
          title: updated.title,
          ctaHref: updated.ctaHref,
          secondaryCtaHref: updated.secondaryCtaHref,
        },
      });
      return serializeSection(updated);
    }
  );

  app.delete(
    "/api/v1/admin/store-config/sections/:id",
    {
      preHandler: [requireAdmin],
      schema: { tags: ["Admin CMS"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      const existing = await db.storefrontSection.findUnique({ where: { id } });
      if (!existing) return reply.status(404).send({ message: "Section not found." });
      await db.storefrontSection.delete({ where: { id } });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STOREFRONT_SECTION_DELETED",
        targetType: "StorefrontSection",
        targetId: existing.id,
        metadata: { title: existing.title },
      });
      return reply.status(204).send();
    }
  );

  app.post(
    "/api/v1/admin/orders/expire-stale",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Orders"],
        response: {
          200: z.object({
            expiredCount: z.number().int(),
            releasedPromos: z.number().int(),
            reconciledPaidCount: z.number().int(),
          }),
          ...errorResponses,
        },
      },
    },
    async () => {
      return expireStalePendingOrders(180);
    }
  );

  // ---------------------------------------------------------------------------
  // Shipping Zones CRUD
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/shipping-zones",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Shipping"],
        response: { 200: z.object({ items: z.array(ShippingZoneSchema) }), ...errorResponses },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const items = await db.shippingZone.findMany({
        where: { storeSlug: brandConfig.storeSlug },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
      return { items };
    }
  );

  app.post(
    "/api/v1/admin/shipping-zones",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Shipping"],
        body: UpsertShippingZoneInputSchema,
        response: { 201: ShippingZoneSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = UpsertShippingZoneInputSchema.parse(request.body);
      const created = await db.shippingZone.create({
        data: { storeSlug: brandConfig.storeSlug, ...body },
      });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "SHIPPING_ZONE_CREATED",
        targetType: "ShippingZone",
        targetId: created.id,
        metadata: { name: created.name, feeMinor: created.feeMinor },
      });
      return reply.status(201).send(created);
    }
  );

  app.put(
    "/api/v1/admin/shipping-zones/:id",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Shipping"],
        params: z.object({ id: z.string() }),
        body: UpsertShippingZoneInputSchema,
        response: { 200: ShippingZoneSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      const body = UpsertShippingZoneInputSchema.parse(request.body);
      const existing = await db.shippingZone.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug },
      });
      if (!existing) return reply.status(404).send({ message: "Shipping zone not found." });
      const updated = await db.shippingZone.update({ where: { id: existing.id }, data: body });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "SHIPPING_ZONE_UPDATED",
        targetType: "ShippingZone",
        targetId: updated.id,
        metadata: { name: updated.name, feeMinor: updated.feeMinor },
      });
      return updated;
    }
  );

  app.delete(
    "/api/v1/admin/shipping-zones/:id",
    {
      preHandler: [requireOwner],
      schema: { tags: ["Admin Shipping"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      const existing = await db.shippingZone.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug },
      });
      if (!existing) return reply.status(404).send({ message: "Shipping zone not found." });
      await db.shippingZone.delete({ where: { id: existing.id } });
      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "SHIPPING_ZONE_DELETED",
        targetType: "ShippingZone",
        targetId: existing.id,
        metadata: { name: existing.name },
      });
      return reply.status(204).send();
    }
  );

  // ---------------------------------------------------------------------------
  // Staff Team & Invitations (Strictly OWNER only)
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/staff",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Staff"],
        response: {
          200: z.object({
            staff: z.array(AuthUserSchema),
            invitations: z.array(StaffInvitationSchema),
          }),
          ...errorResponses,
        },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const [staff, invitations] = await Promise.all([
        db.user.findMany({
          where: {
            storeSlug: brandConfig.storeSlug,
            role: { in: ["OWNER", "STAFF"] },
            isActive: true,
          },
          orderBy: { createdAt: "asc" },
        }),
        db.staffInvitation.findMany({
          where: { storeSlug: brandConfig.storeSlug, acceptedAt: null },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return {
        staff: staff.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          phone: u.phone,
          role: u.role,
        })),
        // Never return invitation codes or hashes from listing endpoints
        invitations: invitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          role: inv.role,
          expiresAt: inv.expiresAt.toISOString(),
          acceptedAt: inv.acceptedAt ? inv.acceptedAt.toISOString() : null,
          createdAt: inv.createdAt.toISOString(),
        })),
      };
    }
  );

  app.post(
    "/api/v1/admin/staff/invite",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Staff"],
        body: StaffInviteInputSchema,
        response: { 201: StaffInvitationSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const body = StaffInviteInputSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const rawToken = `SAL-${generateSecureToken(16)}`;
      const tokenHash = hashToken(rawToken);

      // Keep at most one active pending invitation per email
      const [, inv] = await db.$transaction([
        db.staffInvitation.deleteMany({
          where: { storeSlug: brandConfig.storeSlug, email, acceptedAt: null },
        }),
        db.staffInvitation.create({
          data: {
            storeSlug: brandConfig.storeSlug,
            email,
            role: body.role,
            token: tokenHash,
            invitedBy: request.user.sub,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        }),
      ]);

      await sendStaffInviteEmail({ email: inv.email, role: inv.role, token: rawToken });

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STAFF_INVITED",
        targetType: "StaffInvitation",
        targetId: inv.id,
        metadata: { invitedEmail: inv.email, role: inv.role },
      });

      // Return plaintext invite code once on creation (never stored or returned again)
      return reply.status(201).send({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        token: rawToken,
        expiresAt: inv.expiresAt.toISOString(),
        acceptedAt: null,
        createdAt: inv.createdAt.toISOString(),
      });
    }
  );

  app.delete(
    "/api/v1/admin/staff/invitations/:id",
    {
      preHandler: [requireOwner],
      schema: { tags: ["Admin Staff"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      const existing = await db.staffInvitation.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug },
      });
      if (!existing) {
        return reply.status(404).send({ message: "Invitation not found." });
      }
      await db.staffInvitation.delete({ where: { id: existing.id } });

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STAFF_INVITE_REVOKED",
        targetType: "StaffInvitation",
        targetId: existing.id,
        metadata: { invitedEmail: existing.email, role: existing.role },
      });

      return reply.status(204).send();
    }
  );

  app.delete(
    "/api/v1/admin/staff/:id",
    {
      preHandler: [requireOwner],
      schema: { tags: ["Admin Staff"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };

      if (id === request.user.sub) {
        return reply.status(400).send({ message: "You cannot deactivate your own owner account." });
      }

      const target = await db.user.findFirst({
        where: { id, storeSlug: brandConfig.storeSlug, role: { in: ["OWNER", "STAFF"] } },
      });
      if (!target) {
        return reply.status(404).send({ message: "Staff member not found." });
      }

      await db.user.update({
        where: { id: target.id },
        data: { isActive: false, tokenVersion: { increment: 1 } },
      });

      void writeAuditLog({
        actorId: request.user.sub,
        actorEmail: request.user.email,
        actorRole: request.user.role,
        action: "STAFF_DEACTIVATED",
        targetType: "User",
        targetId: target.id,
        metadata: { email: target.email, role: target.role },
      });

      return reply.status(204).send();
    }
  );

  app.get(
    "/api/v1/admin/audit-logs",
    {
      preHandler: [requireOwner],
      schema: {
        tags: ["Admin Staff"],
        response: {
          200: z.object({
            items: z.array(
              z.object({
                id: z.string(),
                actorEmail: z.string(),
                actorRole: z.string(),
                action: z.string(),
                targetType: z.string(),
                targetId: z.string().nullable(),
                metadata: z.unknown().optional(),
                createdAt: z.string(),
              })
            ),
          }),
          ...errorResponses,
        },
      },
    },
    async (_request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const logs = await db.auditLog.findMany({
        where: { storeSlug: brandConfig.storeSlug },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return {
        items: logs.map((l) => ({
          id: l.id,
          actorEmail: l.actorEmail,
          actorRole: l.actorRole,
          action: l.action,
          targetType: l.targetType,
          targetId: l.targetId,
          metadata: l.metadata ?? undefined,
          createdAt: l.createdAt.toISOString(),
        })),
      };
    }
  );
}
