import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import {
  AdminOverviewSchema,
  CategorySchema,
  ProductSchema,
  ShippingZoneSchema,
  StoreConfigSchema,
  StorefrontSectionSchema,
  UpdateStoreConfigInputSchema,
  UploadMediaResponseSchema,
  UpsertCategoryInputSchema,
  UpsertProductInputSchema,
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
  fabricAndCare: string | null;
  fitAndSizing: string | null;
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
    fabricAndCare: p.fabricAndCare,
    fitAndSizing: p.fitAndSizing,
    status: p.status,
    featured: p.featured,
    categoryId: p.categoryId,
    category: p.category,
    colorways: p.colorways,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function registerAdminRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------------------------
  // Overview KPIs
  // ---------------------------------------------------------------------------
  app.get(
    "/api/v1/admin/overview",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Studio"],
        summary: "Merchant dashboard KPI summary",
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
        lowStockVariants,
      ] = await Promise.all([
        db.product.count({ where: { storeSlug: brandConfig.storeSlug, status: "PUBLISHED" } }),
        db.product.count({ where: { storeSlug: brandConfig.storeSlug, status: "DRAFT" } }),
        db.product.count({ where: { storeSlug: brandConfig.storeSlug, status: "ARCHIVED" } }),
        db.category.count({ where: { storeSlug: brandConfig.storeSlug } }),
        db.shippingZone.count({ where: { storeSlug: brandConfig.storeSlug } }),
        db.order.count({ where: { storeSlug: brandConfig.storeSlug } }),
        db.variant.count({
          where: {
            stockQty: { lte: 3 },
            colorway: { product: { storeSlug: brandConfig.storeSlug } },
          },
        }),
      ]);

      return {
        publishedProducts,
        draftProducts,
        archivedProducts,
        categories,
        shippingZones,
        orders,
        lowStockVariants,
      };
    }
  );

  // ---------------------------------------------------------------------------
  // Media Upload (Cloudflare R2 or Local Dev Fallback)
  // ---------------------------------------------------------------------------
  app.post(
    "/api/v1/admin/media/upload",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Studio"],
        summary: "Upload product or banner image to Cloud R2 (or local dev storage)",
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
  // Categories CRUD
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
      const slug = slugify(body.slug || body.name);
      const created = await db.category.create({
        data: {
          storeSlug: brandConfig.storeSlug,
          name: body.name,
          slug,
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
      const updated = await db.category.update({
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
      return updated;
    }
  );

  app.delete(
    "/api/v1/admin/categories/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Categories"],
        params: z.object({ id: z.string() }),
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(503).send({ message: "Database not configured." });

      const { id } = request.params as { id: string };
      await db.category.delete({ where: { id } });
      return reply.status(204).send();
    }
  );

  // ---------------------------------------------------------------------------
  // Products CRUD (Atomic Product + Colorways + Media Galleries + SKU Matrix)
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
        response: { 200: z.object({ items: z.array(ProductSchema), total: z.number().int() }), ...errorResponses },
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
          fabricAndCare: body.fabricAndCare ?? null,
          fitAndSizing: body.fitAndSizing ?? null,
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
            fabricAndCare: body.fabricAndCare ?? null,
            fitAndSizing: body.fitAndSizing ?? null,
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
      schema: {
        tags: ["Admin Products"],
        params: z.object({ id: z.string() }),
      },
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
          announcementText: "Complimentary Express Delivery in Lagos on Orders Over ₦150,000",
          whatsappNumber: brandConfig.contact.whatsappNumber,
          supportEmail: brandConfig.contact.email,
          defaultCurrency: brandConfig.commerce.defaultCurrency,
          freeShippingThresholdMinor: brandConfig.commerce.freeShippingThresholdMinor,
          accentHex: brandConfig.theme.palette.accent,
        },
        include: {
          sections: { orderBy: { sortOrder: "asc" } },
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
        freeShippingThresholdMinor: record.freeShippingThresholdMinor,
        accentHex: record.accentHex,
        sections: record.sections,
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
          freeShippingThresholdMinor: body.freeShippingThresholdMinor,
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
          freeShippingThresholdMinor: body.freeShippingThresholdMinor,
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
        freeShippingThresholdMinor: record.freeShippingThresholdMinor,
        accentHex: record.accentHex,
        sections: record.sections,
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
          desktopImageUrl: body.desktopImageUrl || null,
          mobileImageUrl: body.mobileImageUrl || null,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
        },
      });
      return reply.status(201).send(section);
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
          desktopImageUrl: body.desktopImageUrl || null,
          mobileImageUrl: body.mobileImageUrl || null,
          sortOrder: body.sortOrder,
          isActive: body.isActive,
        },
      });
      return updated;
    }
  );

  app.delete(
    "/api/v1/admin/store-config/sections/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin CMS"],
        params: z.object({ id: z.string() }),
      },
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
  // Nigerian & International Delivery Zones CRUD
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
        data: {
          storeSlug: brandConfig.storeSlug,
          ...body,
        },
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
      const updated = await db.shippingZone.update({
        where: { id },
        data: body,
      });
      return updated;
    }
  );

  app.delete(
    "/api/v1/admin/shipping-zones/:id",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin Shipping"],
        params: z.object({ id: z.string() }),
      },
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
