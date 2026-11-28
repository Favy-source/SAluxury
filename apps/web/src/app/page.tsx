"use client";

import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import {
  useCategories,
  useCollections,
  useProducts,
  useStorefrontConfig,
} from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { StorefrontChrome } from "@/components/StorefrontChrome";
import { ProductCard } from "@/components/ProductCard";

const DEFAULT_CATEGORY_TONES = ["#D7CCC0", "#9E968E", "#7B5B3F", "#3A3A38"];
const DEFAULT_COLLECTION_TONES = ["#B6A28B", "#3B4A66", "#23211E"];

export default function StorefrontHomePage() {
  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: categoriesData, isLoading: catsLoading } = useCategories(apiClient);
  const { data: collectionsData } = useCollections(apiClient);
  const { data: newArrivalsData, isLoading: prodsLoading } = useProducts(apiClient, {
    sort: "newest",
    limit: 4,
  });

  const hero = storeConfig?.sections?.find((s) => s.type === "HERO");
  const categories = categoriesData?.items ?? [];
  const collections = collectionsData?.items ?? [];
  const newArrivals = newArrivalsData?.items ?? [];
  const whatsappClean = (
    storeConfig?.whatsappNumber ?? brandConfig.contact.whatsappNumber
  ).replace(/[^0-9]/g, "");

  return (
    <StorefrontChrome>
      {/* 1. Full-Bleed Dark Editorial Hero (16:9 desktop / 4:5 mobile — Matches Mockup Page 1) */}
      <section className="relative bg-[#262320] text-white overflow-hidden">
        <div className="relative min-h-[480px] sm:min-h-[540px] lg:aspect-[16/9] lg:max-h-[700px] w-full flex items-end">
          {hero?.desktopImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hero.desktopImageUrl}
              alt={hero.title}
              className="hidden sm:block absolute inset-0 w-full h-full object-cover"
            />
          )}
          {(hero?.mobileImageUrl || hero?.desktopImageUrl) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hero.mobileImageUrl || hero.desktopImageUrl || ""}
              alt={hero.title}
              className="sm:hidden absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/15" />

          <div className="relative z-10 max-w-[1380px] w-full mx-auto px-4 sm:px-6 pb-12 sm:pb-16 lg:pb-20 pt-24 space-y-4 sm:space-y-5">
            <p className="text-[10px] sm:text-[11px] tracking-editorial uppercase text-white/80 min-h-[1rem]">
              {hero?.eyebrow ?? `${brandConfig.shortName} · ${brandConfig.contact.city.toUpperCase()}`}
            </p>
            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-normal leading-[1.02] tracking-tight max-w-3xl">
              {hero?.title ?? "Architecture in motion"}
            </h1>
            <p className="text-xs sm:text-sm text-white/85 max-w-md leading-relaxed">
              {hero?.subtitle ??
                "Sculpted tailoring and hand-finished textiles, cut in Lagos for heat, movement and presence."}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                href={hero?.ctaHref || "/shop?category=women"}
                className="min-h-[46px] px-7 bg-white text-brand-ink text-[11px] tracking-caps uppercase font-medium inline-flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                {hero?.ctaLabel || "Shop Women"}
              </Link>
              <Link
                href={hero?.secondaryCtaHref || "/shop?category=men"}
                className="min-h-[46px] px-7 border border-white/75 text-white text-[11px] tracking-caps uppercase font-medium inline-flex items-center justify-center hover:bg-white hover:text-brand-ink transition-colors"
              >
                {hero?.secondaryCtaLabel || "Shop Men"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category (4-col 3:4 Editorial Cards — Matches Mockup Page 1) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="flex items-end justify-between mb-8">
          <h2 className="font-display text-3xl sm:text-4xl font-normal">Shop by category</h2>
          <Link
            href="/shop"
            className="text-[11px] tracking-caps uppercase border-b border-brand-ink pb-0.5"
          >
            View all
          </Link>
        </div>

        {catsLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-[3/4] bg-brand-surface animate-pulse" />
                <div className="h-4 w-24 bg-brand-surface animate-pulse" />
              </div>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="border border-brand-border bg-brand-surface/50 p-10 text-center space-y-2">
            <p className="font-display text-2xl">Departments ready for merchandising</p>
            <p className="text-xs text-brand-muted max-w-md mx-auto">
              Add your departments (Women, Men, Accessories, New Arrivals) in the Admin Studio and
              they will appear here live.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {categories.slice(0, 4).map((cat, idx) => (
              <Link
                key={cat.id}
                href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                className="group block space-y-3"
              >
                <div
                  className="relative aspect-[3/4] w-full overflow-hidden"
                  style={{ backgroundColor: DEFAULT_CATEGORY_TONES[idx % DEFAULT_CATEGORY_TONES.length] }}
                >
                  {cat.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] tracking-caps uppercase font-medium">
                  <span>{cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-brand-muted group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 3. New Arrivals (4-col Live Swatch Cards — Matches Mockup Page 2) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 pb-16 sm:pb-24">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
              Just Landed
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-normal">New arrivals</h2>
          </div>
          <Link
            href="/shop"
            className="text-[11px] tracking-caps uppercase border-b border-brand-ink pb-0.5"
          >
            View all
          </Link>
        </div>

        {prodsLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-[3/4] bg-brand-surface animate-pulse" />
                <div className="h-4 w-3/4 bg-brand-surface animate-pulse" />
                <div className="h-3 w-1/2 bg-brand-surface animate-pulse" />
              </div>
            ))}
          </div>
        ) : newArrivals.length === 0 ? (
          <div className="border border-brand-border bg-brand-surface/50 p-12 text-center space-y-2">
            <p className="font-display text-2xl">New season pieces arriving soon</p>
            <p className="text-xs text-brand-muted max-w-md mx-auto">
              Publish products in the Admin Studio and they will appear live here with color
              swatches, quick-add sizing, and pricing.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 4. The Atelier Editorial Split (Matches Mockup Page 2) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 pb-16 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          <div className="lg:col-span-6">
            <div className="aspect-[4/5] w-full bg-[#C7B9A5] relative overflow-hidden">
              {storeConfig?.sections?.find((s) => s.type === "EDITORIAL_SPLIT")?.desktopImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={
                    storeConfig.sections.find((s) => s.type === "EDITORIAL_SPLIT")
                      ?.desktopImageUrl || ""
                  }
                  alt="The Atelier"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-end p-5">
                  <span className="text-[10px] tracking-editorial uppercase text-brand-ink/70">
                    LOOKBOOK 4:5 · ATELIER, {brandConfig.contact.city.toUpperCase()}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5 max-w-lg">
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted">The Atelier</p>
            <h2 className="font-display text-4xl sm:text-5xl leading-[1.08] font-normal">
              Made in {brandConfig.contact.city}, finished by hand
            </h2>
            <p className="text-sm text-brand-muted leading-relaxed">
              Each piece begins with tactile luxury textiles — adire, aso-oke, washed linen, and
              tailored weaves — cut and finished in small runs to be worn for years.
            </p>
            <div className="pt-2">
              <Link
                href="/shop"
                className="min-h-[46px] px-7 bg-brand-ink text-brand-onInk text-[11px] tracking-caps uppercase font-medium inline-flex items-center justify-center hover:opacity-90"
              >
                Discover the Story
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Live Editorial Collections (3-col Tall Cards — Matches Mockup Page 3) */}
      {collections.length > 0 && (
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 pb-16 sm:pb-24">
          <h2 className="font-display text-3xl sm:text-4xl font-normal mb-8">Collections</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            {collections.slice(0, 3).map((col, idx) => (
              <Link
                key={col.id}
                href={`/shop?search=${encodeURIComponent(col.title)}`}
                className="group relative aspect-[3/4] overflow-hidden flex items-end p-6 text-white"
                style={{
                  backgroundColor: DEFAULT_COLLECTION_TONES[idx % DEFAULT_COLLECTION_TONES.length],
                }}
              >
                {col.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={col.imageUrl}
                    alt={col.title}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <div className="relative z-10 space-y-1">
                  <p className="text-[10px] tracking-editorial uppercase opacity-80 tabular-nums">
                    {col.productCount} {col.productCount === 1 ? "Piece" : "Pieces"}
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-normal">{col.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Private Styling on WhatsApp Concierge Band (Matches Mockup Page 3) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6">
        <div className="bg-brand-surface border border-brand-border p-6 sm:p-10 lg:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-normal">
              Private styling, on WhatsApp
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
              Sizing advice, fittings at our {brandConfig.contact.city} boutique, or a look put
              together for an occasion — our stylists reply the same day.
            </p>
          </div>
          <a
            href={`https://wa.me/${whatsappClean}`}
            target="_blank"
            rel="noreferrer"
            className="min-h-[46px] px-7 bg-brand-ink text-brand-onInk text-[11px] tracking-caps uppercase font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Chat with a Stylist
          </a>
        </div>
      </section>
    </StorefrontChrome>
  );
}
