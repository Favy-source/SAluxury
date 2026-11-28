import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import { CategorySchema, ProductSchema } from "@saluxury/types";
import { getDb } from "../db";
import { errorResponses } from "../utils/http";

export async function registerCatalogRoutes(app: FastifyInstance) {
  app.get(
    "/api/v1/catalog/categories",
    {
      schema: {
        tags: ["Catalog"],
        summary: "List visible storefront categories",
        response: {
          200: z.object({
            items: z.array(CategorySchema),
          }),
        },
      },
    },
    async () => {
      const db = getDb();
      if (!db) return { items: [] };

      try {
        const categories = await db.category.findMany({
          where: { storeSlug: brandConfig.storeSlug, isVisible: true },
          orderBy: { sortOrder: "asc" },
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
    "/api/v1/catalog/products",
    {
      schema: {
        tags: ["Catalog"],
        summary: "List published products with colorways, media, and size variants",
        querystring: z.object({
          category: z.string().optional(),
          search: z.string().optional(),
          featured: z.string().optional(),
        }),
        response: {
          200: z.object({
            items: z.array(ProductSchema),
            total: z.number().int(),
          }),
        },
      },
    },
    async (request) => {
      const db = getDb();
      if (!db) return { items: [], total: 0 };

      const { category, search, featured } = request.query as {
        category?: string;
        search?: string;
        featured?: string;
      };

      try {
        const products = await db.product.findMany({
          where: {
            storeSlug: brandConfig.storeSlug,
            status: "PUBLISHED",
            ...(featured === "true" ? { featured: true } : {}),
            ...(category ? { category: { slug: category } } : {}),
            ...(search
              ? {
                  OR: [
                    { title: { contains: search, mode: "insensitive" } },
                    { description: { contains: search, mode: "insensitive" } },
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

        const items = products.map((p) => ({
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

        return { items, total: items.length };
      } catch {
        return { items: [], total: 0 };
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
  );
}
