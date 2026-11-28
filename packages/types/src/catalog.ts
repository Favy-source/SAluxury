import { z } from "zod";

export const ProductStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type ProductStatus = z.infer<typeof ProductStatusSchema>;

export const CategorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type Category = z.infer<typeof CategorySchema>;

export const CollectionSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
  productCount: z.number().int().default(0),
});
export type Collection = z.infer<typeof CollectionSchema>;

export const ProductMediaSchema = z.object({
  id: z.string(),
  url: z.string(),
  altText: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type ProductMedia = z.infer<typeof ProductMediaSchema>;

export const VariantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  size: z.string(),
  priceMinor: z.number().int().nonnegative(),
  compareAtMinor: z.number().int().nonnegative().nullable().optional(),
  stockQty: z.number().int().nonnegative(),
});
export type Variant = z.infer<typeof VariantSchema>;

export const ColorwaySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  hexCode: z.string(),
  swatchImageUrl: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
  media: z.array(ProductMediaSchema).default([]),
  variants: z.array(VariantSchema).default([]),
});
export type Colorway = z.infer<typeof ColorwaySchema>;

export const ProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  description: z.string(),
  fabricType: z.string().nullable().optional(),
  fabricAndCare: z.string().nullable().optional(),
  fitAndSizing: z.string().nullable().optional(),
  badge: z.string().nullable().optional(),
  metaDescription: z.string().nullable().optional(),
  status: ProductStatusSchema,
  featured: z.boolean().default(false),
  categoryId: z.string().nullable().optional(),
  category: CategorySchema.nullable().optional(),
  colorways: z.array(ColorwaySchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Product = z.infer<typeof ProductSchema>;

export const CatalogFacetsSchema = z.object({
  colors: z.array(z.object({ name: z.string(), slug: z.string(), hexCode: z.string() })),
  sizes: z.array(z.string()),
  fabrics: z.array(z.string()),
});
export type CatalogFacets = z.infer<typeof CatalogFacetsSchema>;

export const ProductListResponseSchema = z.object({
  items: z.array(ProductSchema),
  total: z.number().int(),
  facets: CatalogFacetsSchema.optional(),
});
export type ProductListResponse = z.infer<typeof ProductListResponseSchema>;
