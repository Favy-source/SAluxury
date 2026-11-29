import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import {
  CategorySchema,
  CollectionSchema,
  ProductListResponseSchema,
  ProductSchema,
} from "@saluxury/types";
import { getDb } from "../db";
import { errorResponses } from "../utils/http";

export async function registerCatalogRoutes(app: FastifyInstance) {
  app.get(
    "/api/v1/catalog/categories",
    {
      schema: {
        tags: ["Catalog"],
        summary: "List visible storefront categories from live DB",
        response: { 200: z.object({ items: z.array(CategorySchema) }) },
      },
    },
    async () => {
      const db = getDb();
      if (!db) return { items: [] };

      try {
        const categories = await db.category.findMany({
          where: { storeSlug: brandConfig.storeSlug, isVisible: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        });

        return {
          items: categories.map((c) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            description: c.description,
            imageUrl: c.imageUrl,
            parentId: c.parentId,
            sortOrder: c.sortOrder,
          })),
        };
      } catch {
        return { items: [] };
      }
    }
  );

  app.get(
    "/api/v1/catalog/collections",
    {
      schema: {
        tags: ["Catalog"],
        summary: "List visible editorial collections with live published product counts",
        response: { 200: z.object({ items: z.array(CollectionSchema) }) },
      },
    },
    async () => {
      const db = getDb();
      if (!db) return { items: [] };

      try {
        const collections = await db.collection.findMany({
          where: { storeSlug: brandConfig.storeSlug, isVisible: true },
          orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
          include: {
            _count: {
              select: { products: true },
            },
          },
        });

        return {
          items: collections.map((c) => ({
            id: c.id,
            slug: c.slug,
            title: c.title,
            description: c.description,
            imageUrl: c.imageUrl,
            sortOrder: c.sortOrder,
            productCount: c._count.products,
          })),
        };
      } catch {
        return { items: [] };
      }
    }
  );

  app.get(
    "/api/v1/catalog/products",
    {
      schema: {
        tags: ["Catalog"],
        summary: "List published products with DB-level faceted filtering, sorting & pagination",
        querystring: z.object({
          category: z.string().optional(),
          color: z.string().optional(),
          size: z.string().optional(),
          fabric: z.string().optional(),
          minPrice: z.coerce.number().int().nonnegative().optional(),
          maxPrice: z.coerce.number().int().nonnegative().optional(),
          search: z.string().max(120).optional(),
          featured: z.string().optional(),
          sort: z.enum(["featured", "newest", "price_asc", "price_desc"]).optional(),
          limit: z.coerce.number().int().min(1).max(60).optional(),
          offset: z.coerce.number().int().min(0).optional(),
        }),
        response: { 200: ProductListResponseSchema },
      },
    },
    async (request) => {
      const db = getDb();
      if (!db) {
        return { items: [], total: 0, facets: { colors: [], sizes: [], fabrics: [] } };
      }

      const q = request.query as {
        category?: string;
        color?: string;
        size?: string;
        fabric?: string;
        minPrice?: number;
        maxPrice?: number;
        search?: string;
        featured?: string;
        sort?: "featured" | "newest" | "price_asc" | "price_desc";
        limit?: number;
        offset?: number;
      };

      const limit = q.limit ?? 24;
      const offset = q.offset ?? 0;

      const baseWhere: Prisma.ProductWhereInput = {
        storeSlug: brandConfig.storeSlug,
        status: "PUBLISHED",
        ...(q.featured === "true" ? { featured: true } : {}),
        ...(q.category && q.category !== "all" && q.category !== "new-arrivals"
          ? { category: { slug: q.category } }
          : {}),
        ...(q.search
          ? {
              OR: [
                { title: { contains: q.search, mode: "insensitive" } },
                { subtitle: { contains: q.search, mode: "insensitive" } },
                { description: { contains: q.search, mode: "insensitive" } },
                { fabricType: { contains: q.search, mode: "insensitive" } },
              ],
            }
          : {}),
      };

      const colorwayConditions: Prisma.ColorwayWhereInput[] = [];
      if (q.color) {
        colorwayConditions.push({
          OR: [
            { slug: { equals: q.color, mode: "insensitive" } },
            { name: { equals: q.color, mode: "insensitive" } },
          ],
        });
      }
      if (q.size || q.minPrice !== undefined || q.maxPrice !== undefined) {
        colorwayConditions.push({
          variants: {
            some: {
              ...(q.size ? { size: { equals: q.size, mode: "insensitive" } } : {}),
              ...(q.minPrice !== undefined || q.maxPrice !== undefined
                ? {
                    priceMinor: {
                      ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}),
                      ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {}),
                    },
                  }
                : {}),
            },
          },
        });
      }

      const filteredWhere: Prisma.ProductWhereInput = {
        ...baseWhere,
        ...(q.fabric ? { fabricType: { equals: q.fabric, mode: "insensitive" } } : {}),
        ...(colorwayConditions.length > 0
          ? { colorways: { some: { AND: colorwayConditions } } }
          : {}),
      };

      try {
        const orderBy: Prisma.ProductOrderByWithRelationInput[] =
          q.sort === "featured"
            ? [{ featured: "desc" }, { createdAt: "desc" }]
            : [{ createdAt: "desc" }];

        const isPriceSort = q.sort === "price_asc" || q.sort === "price_desc";

        const [total, rawProducts, fabricRows, colorRows, sizeRows] = await Promise.all([
          db.product.count({ where: filteredWhere }),
          db.product.findMany({
            where: filteredWhere,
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
            orderBy,
            skip: isPriceSort ? undefined : offset,
            take: isPriceSort ? 200 : limit,
          }),
          db.product.findMany({
            where: { ...baseWhere, fabricType: { not: null } },
            select: { fabricType: true },
            distinct: ["fabricType"],
            take: 100,
          }),
          db.colorway.findMany({
            where: { product: baseWhere },
            select: { name: true, slug: true, hexCode: true },
            distinct: ["slug"],
            take: 100,
          }),
          db.variant.findMany({
            where: { colorway: { product: baseWhere } },
            select: { size: true },
            distinct: ["size"],
            take: 50,
          }),
        ]);

        let paged = rawProducts;
        if (isPriceSort) {
          const minPriceOf = (p: (typeof rawProducts)[number]) => {
            const prices = p.colorways.flatMap((cw) => cw.variants.map((v) => v.priceMinor));
            return prices.length ? Math.min(...prices) : 0;
          };
          paged = [...rawProducts]
            .sort((a, b) =>
              q.sort === "price_asc"
                ? minPriceOf(a) - minPriceOf(b)
                : minPriceOf(b) - minPriceOf(a)
            )
            .slice(offset, offset + limit);
        }

        const items = paged.map((p) => ({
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
          category: p.category
            ? {
                id: p.category.id,
                slug: p.category.slug,
                name: p.category.name,
                description: p.category.description,
                imageUrl: p.category.imageUrl,
                parentId: p.category.parentId,
                sortOrder: p.category.sortOrder,
              }
            : null,
          colorways: p.colorways.map((cw) => ({
            id: cw.id,
            name: cw.name,
            slug: cw.slug,
            hexCode: cw.hexCode,
            swatchImageUrl: cw.swatchImageUrl,
            sortOrder: cw.sortOrder,
            media: cw.media.map((m) => ({
              id: m.id,
              url: m.url,
              altText: m.altText,
              sortOrder: m.sortOrder,
            })),
            variants: cw.variants.map((v) => ({
              id: v.id,
              sku: v.sku,
              size: v.size,
              priceMinor: v.priceMinor,
              compareAtMinor: v.compareAtMinor,
              stockQty: v.stockQty,
            })),
          })),
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        }));

        const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL", "One Size"];
        const sortedSizes = sizeRows
          .map((r) => r.size)
          .sort((a, b) => {
            const ia = sizeOrder.indexOf(a);
            const ib = sizeOrder.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b);
          });

        return {
          items,
          total,
          facets: {
            colors: colorRows,
            sizes: sortedSizes,
            fabrics: fabricRows
              .map((r) => r.fabricType)
              .filter((f): f is string => Boolean(f))
              .sort(),
          },
        };
      } catch {
        return { items: [], total: 0, facets: { colors: [], sizes: [], fabrics: [] } };
      }
    }
  );

  app.get(
    "/api/v1/catalog/products/:slug",
    {
      schema: {
        tags: ["Catalog"],
        summary: "Fetch single published product detail by slug",
        params: z.object({ slug: z.string() }),
        response: { 200: ProductSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const db = getDb();
      if (!db) return reply.status(404).send({ message: "Product not found." });

      const { slug } = request.params as { slug: string };
      const p = await db.product.findFirst({
        where: { storeSlug: brandConfig.storeSlug, slug, status: "PUBLISHED" },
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

      if (!p) return reply.status(404).send({ message: "Product not found." });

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
  );
}
