import type { FastifyInstance } from "fastify";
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
        summary: "List published products with real-time faceted filtering, sorting & pagination",
        querystring: z.object({
          category: z.string().optional(),
          color: z.string().optional(),
          size: z.string().optional(),
          fabric: z.string().optional(),
          minPrice: z.coerce.number().int().nonnegative().optional(),
          maxPrice: z.coerce.number().int().nonnegative().optional(),
          search: z.string().optional(),
          featured: z.string().optional(),
          sort: z.enum(["featured", "newest", "price_asc", "price_desc"]).optional(),
          limit: z.coerce.number().int().min(1).max(100).optional(),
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

      try {
        // Fetch live published items matching base scope to build exact real-time facets
        const baseProducts = await db.product.findMany({
          where: {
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
          orderBy: { createdAt: "desc" },
        });

        // Compute live facets from actual published stock
        const colorMap = new Map<string, { name: string; slug: string; hexCode: string }>();
        const sizeSet = new Set<string>();
        const fabricSet = new Set<string>();

        for (const p of baseProducts) {
          if (p.fabricType) fabricSet.add(p.fabricType);
          for (const cw of p.colorways) {
            if (!colorMap.has(cw.slug)) {
              colorMap.set(cw.slug, { name: cw.name, slug: cw.slug, hexCode: cw.hexCode });
            }
            for (const v of cw.variants) {
              sizeSet.add(v.size);
            }
          }
        }

        // Apply active facet filters
        let filtered = baseProducts.filter((p) => {
          if (q.fabric && p.fabricType?.toLowerCase() !== q.fabric.toLowerCase()) {
            return false;
          }
          if (q.color) {
            const hasColor = p.colorways.some(
              (cw) =>
                cw.slug.toLowerCase() === q.color!.toLowerCase() ||
                cw.name.toLowerCase() === q.color!.toLowerCase()
            );
            if (!hasColor) return false;
          }
          if (q.size) {
            const hasSize = p.colorways.some((cw) =>
              cw.variants.some((v) => v.size.toLowerCase() === q.size!.toLowerCase())
            );
            if (!hasSize) return false;
          }
          if (q.minPrice !== undefined || q.maxPrice !== undefined) {
            const prices = p.colorways.flatMap((cw) => cw.variants.map((v) => v.priceMinor));
            const minP = prices.length ? Math.min(...prices) : 0;
            if (q.minPrice !== undefined && minP < q.minPrice) return false;
            if (q.maxPrice !== undefined && minP > q.maxPrice) return false;
          }
          return true;
        });

        const minPriceOf = (p: (typeof filtered)[number]) => {
          const prices = p.colorways.flatMap((cw) => cw.variants.map((v) => v.priceMinor));
          return prices.length ? Math.min(...prices) : 0;
        };

        if (q.sort === "price_asc") {
          filtered = [...filtered].sort((a, b) => minPriceOf(a) - minPriceOf(b));
        } else if (q.sort === "price_desc") {
          filtered = [...filtered].sort((a, b) => minPriceOf(b) - minPriceOf(a));
        } else if (q.sort === "featured") {
          filtered = [...filtered].sort((a, b) => Number(b.featured) - Number(a.featured));
        }

        const total = filtered.length;
        const offset = q.offset ?? 0;
        const limit = q.limit ?? 24;
        const paged = filtered.slice(offset, offset + limit);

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
        const sortedSizes = Array.from(sizeSet).sort((a, b) => {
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
            colors: Array.from(colorMap.values()),
            sizes: sortedSizes,
            fabrics: Array.from(fabricSet).sort(),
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
