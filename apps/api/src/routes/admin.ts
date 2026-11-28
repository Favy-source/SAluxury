import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import {
  AdminOrderSummarySchema,
  AdminOverviewSchema,
  CategorySchema,
  CollectionSchema,
  OrderStatusSchema,
  ProductSchema,
  PromoCodeSchema,
  ShippingZoneSchema,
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
import { requireAdmin } from "../plugins/auth";
import { storeUploadedImage } from "../services/storage";
import { slugify } from "../utils/slug";
import { errorResponses } from "../utils/http";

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
      await db.product.delete({ where: { id } });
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
      const o = await db.order.update({
        where: { id },
        data: {
          status: body.status,
          ...(body.trackingNote !== undefined ? { trackingNote: body.trackingNote } : {}),
        },
      });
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
      preHandler: [requireAdmin],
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
      preHandler: [requireAdmin],
      schema: { tags: ["Admin Promo Codes"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      await db.promoCode.delete({ where: { id } });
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
          ctaHref: body.ctaHref ?? null,
          secondaryCtaLabel: body.secondaryCtaLabel ?? null,
          secondaryCtaHref: body.secondaryCtaHref ?? null,
          textTheme: body.textTheme,
          desktopImageUrl: body.desktopImageUrl || null,
          mobileImageUrl: body.mobileImageUrl || null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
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
          ctaHref: body.ctaHref ?? null,
          secondaryCtaLabel: body.secondaryCtaLabel ?? null,
          secondaryCtaHref: body.secondaryCtaHref ?? null,
          textTheme: body.textTheme,
          desktopImageUrl: body.desktopImageUrl || null,
          mobileImageUrl: body.mobileImageUrl || null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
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
      await db.storefrontSection.delete({ where: { id } });
      return reply.status(204).send();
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
      preHandler: [requireAdmin],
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
      return reply.status(201).send(created);
    }
  );

  app.put(
    "/api/v1/admin/shipping-zones/:id",
    {
      preHandler: [requireAdmin],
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
      return db.shippingZone.update({ where: { id }, data: body });
    }
  );

  app.delete(
    "/api/v1/admin/shipping-zones/:id",
    {
      preHandler: [requireAdmin],
      schema: { tags: ["Admin Shipping"], params: z.object({ id: z.string() }) },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });
      const { id } = request.params as { id: string };
      await db.shippingZone.delete({ where: { id } });
      return reply.status(204).send();
    }
  );
}
