import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { brandConfig } from "@saluxury/brand-config";
import { ShippingZoneSchema, StoreConfigSchema } from "@saluxury/types";
import { getDb } from "../db";

function defaultStoreConfig() {
  return {
    storeSlug: brandConfig.storeSlug,
    brandName: brandConfig.name,
    tagline: brandConfig.tagline,
    logoUrl: null,
    announcementText: "Complimentary Express Delivery in Lagos on Orders Over ₦150,000",
    whatsappNumber: brandConfig.contact.whatsappNumber,
    supportEmail: brandConfig.contact.email,
    defaultCurrency: brandConfig.commerce.defaultCurrency,
    freeShippingThresholdMinor: brandConfig.commerce.freeShippingThresholdMinor,
    accentHex: brandConfig.theme.palette.accent,
    sections: [
      {
        id: "default-hero",
        type: "HERO" as const,
        eyebrow: "NEW SEASON EDITORIAL",
        title: "Architectural Form. Effortless Luxury.",
        subtitle:
          "Configure your campaign imagery, headlines, and collections directly from the Merchant Admin Studio.",
        ctaLabel: "Explore Collection",
        ctaHref: "/shop",
        desktopImageUrl: null,
        mobileImageUrl: null,
        sortOrder: 0,
        isActive: true,
      },
    ],
  };
}

export async function registerStorefrontRoutes(app: FastifyInstance) {
  app.get(
    "/api/v1/storefront/config",
    {
      schema: {
        tags: ["Storefront CMS"],
        summary: "Fetch active white-label store configuration and CMS homepage sections",
        response: {
          200: StoreConfigSchema,
        },
      },
    },
    async () => {
      const db = getDb();
      if (!db) {
        return defaultStoreConfig();
      }

      try {
        const record = await db.storeConfig.findUnique({
          where: { storeSlug: brandConfig.storeSlug },
          include: {
            sections: {
              where: { isActive: true },
              orderBy: { sortOrder: "asc" },
            },
          },
        });

        if (!record) {
          return defaultStoreConfig();
        }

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
          sections: record.sections.map((s) => ({
            id: s.id,
            type: s.type,
            eyebrow: s.eyebrow,
            title: s.title,
            subtitle: s.subtitle,
            ctaLabel: s.ctaLabel,
            ctaHref: s.ctaHref,
            desktopImageUrl: s.desktopImageUrl,
            mobileImageUrl: s.mobileImageUrl,
            sortOrder: s.sortOrder,
            isActive: s.isActive,
          })),
        };
      } catch {
        return defaultStoreConfig();
      }
    }
  );

  app.get(
    "/api/v1/storefront/shipping-zones",
    {
      schema: {
        tags: ["Storefront CMS"],
        summary: "List active delivery zones for checkout",
        response: { 200: z.object({ items: z.array(ShippingZoneSchema) }) },
      },
    },
    async () => {
      const db = getDb();
      if (!db) return { items: [] };
      try {
        const items = await db.shippingZone.findMany({
          where: { storeSlug: brandConfig.storeSlug, isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        });
        return { items };
      } catch {
        return { items: [] };
      }
    }
  );
}
