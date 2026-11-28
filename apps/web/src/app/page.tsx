"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ShoppingBag, User, Heart, ArrowRight, Menu, X } from "lucide-react";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useApiHealth, useCategories, useProducts, useStorefrontConfig } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";

export default function StorefrontHome() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: health } = useApiHealth(apiClient);
  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: categoriesData } = useCategories(apiClient);
  const { data: productsData } = useProducts(apiClient, { featured: true });

  const brandName = storeConfig?.brandName ?? brandConfig.name;
  const announcement =
    storeConfig?.announcementText ??
    `Complimentary Express Delivery in ${brandConfig.contact.city} on Orders Over ${formatMoney(
      brandConfig.commerce.freeShippingThresholdMinor,
      brandConfig.commerce.defaultCurrency
    )}`;

  const navItems = categoriesData?.items?.length
    ? categoriesData.items
    : brandConfig.defaultNavigation.map((item, idx) => ({
        id: item.slug,
        slug: item.slug,
        name: item.label,
        sortOrder: idx,
      }));

  const hero = storeConfig?.sections?.[0] ?? {
    eyebrow: "NEW SEASON EDITORIAL",
    title: "Architectural Form. Effortless Luxury.",
    subtitle:
      "Elevated clothing and accessories crafted for movement, presence, and timeless ease.",
    ctaLabel: "Explore Collection",
    ctaHref: "/shop",
  };

  const featuredProducts = productsData?.items ?? [];

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      {/* Fixed-height Announcement Bar (prevents CLS when dynamic text loads) */}
      <div className="h-9 bg-brand-ink text-brand-onInk px-4 flex items-center justify-center">
        <p className="text-[10px] sm:text-[11px] tracking-caps uppercase truncate max-w-full">
          {announcement}
        </p>
      </div>

      {/* Sticky Editorial Navigation (fixed h-16, zero CLS) */}
      <header className="sticky top-0 z-30 h-16 bg-brand-canvas/95 backdrop-blur border-b border-brand-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden -ml-2 p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-brand-ink"
            >
              <Menu className="w-5 h-5" strokeWidth={1.6} />
            </button>

            <Link
              href="/"
              className="font-display text-xl sm:text-2xl tracking-[0.2em] uppercase font-medium whitespace-nowrap truncate"
            >
              {brandName}
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-7 text-xs tracking-caps uppercase font-medium">
            {navItems.map((cat) => (
              <Link
                key={cat.id}
                href={`#${cat.slug}`}
                className="text-brand-ink/80 hover:text-brand-ink transition-colors whitespace-nowrap"
              >
                {cat.name}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              aria-label="Search"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-brand-ink/80 hover:text-brand-ink"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              aria-label="Wishlist"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] items-center justify-center text-brand-ink/80 hover:text-brand-ink"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              aria-label="Account"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] items-center justify-center text-brand-ink/80 hover:text-brand-ink"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              aria-label="Shopping Bag"
              className="min-w-[44px] min-h-[44px] px-2 inline-flex items-center justify-center gap-1.5 text-brand-ink/80 hover:text-brand-ink"
            >
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.6} />
              <span className="text-xs font-medium tabular-nums">0</span>
            </button>
          </div>
        </div>
      </header>

      {/* Fixed Overlay Mobile Drawer (never causes document reflow / CLS) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-[85vw] max-w-xs bg-brand-canvas border-r border-brand-border flex flex-col justify-between p-6">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-brand-border pb-4">
                <span className="font-display text-xl tracking-[0.2em] uppercase">
                  {brandName}
                </span>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" strokeWidth={1.6} />
                </button>
              </div>
              <nav className="flex flex-col">
                {navItems.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`#${cat.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3.5 border-b border-brand-border/60 text-xs tracking-caps uppercase font-medium flex items-center justify-between"
                  >
                    {cat.name}
                    <ArrowRight className="w-4 h-4 text-brand-muted" />
                  </Link>
                ))}
              </nav>
            </div>
            <div className="pt-6 border-t border-brand-border flex items-center gap-4 text-xs uppercase tracking-caps text-brand-muted">
              <span className="inline-flex items-center gap-1.5">
                <User className="w-4 h-4" /> Account
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart className="w-4 h-4" /> Saved
              </span>
            </div>
          </aside>
        </div>
      )}

      {/* Hero Section (reserved min-height prevents CLS on hydration/CMS load) */}
      <main className="flex-1">
        <section className="relative bg-brand-surface border-b border-brand-border min-h-[420px] sm:min-h-[480px] lg:min-h-[540px] flex items-center">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-8 space-y-5 sm:space-y-6">
              <p className="text-[11px] sm:text-xs tracking-editorial uppercase text-brand-muted min-h-[1rem]">
                {hero.eyebrow ?? ""}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-normal leading-[1.05] tracking-tight">
                {hero.title}
              </h1>
              <p className="text-sm sm:text-base text-brand-muted max-w-xl leading-relaxed min-h-[3rem]">
                {hero.subtitle ?? ""}
              </p>
              <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <a
                  href="#catalog"
                  className="min-h-[48px] inline-flex items-center justify-center gap-3 bg-brand-ink text-brand-onInk px-7 py-3.5 text-xs tracking-caps uppercase font-medium hover:opacity-90 transition-opacity"
                >
                  {hero.ctaLabel ?? "Shop Now"}
                  <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                </a>
                <a
                  href="http://localhost:3001"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 border border-brand-ink px-6 py-3.5 text-xs tracking-caps uppercase font-medium hover:bg-brand-ink hover:text-brand-onInk transition-colors"
                >
                  Merchant Studio
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 lg:justify-self-end w-full sm:w-auto">
              <div className="bg-brand-canvas border border-brand-border p-5 space-y-2 text-xs sm:min-w-[260px]">
                <p className="tracking-caps uppercase text-brand-muted">Platform Status</p>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-brand-muted">Storefront API</span>
                  <span className="font-medium tabular-nums">
                    {health ? "Connected" : "Standby"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-brand-muted">Cloud Postgres</span>
                  <span className="font-medium capitalize">
                    {health?.database ?? "standby"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-brand-muted">Currency</span>
                  <span className="font-medium">{brandConfig.commerce.defaultCurrency}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Department Pillars (strict aspect-[3/4] prevents media CLS) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8 sm:mb-10">
            <div>
              <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1.5">
                Departments
              </p>
              <h2 className="font-display text-3xl sm:text-4xl">Curated Categories</h2>
            </div>
            <span className="text-[11px] tracking-caps uppercase text-brand-muted">
              Managed via Admin Studio
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {navItems.slice(0, 4).map((cat) => (
              <div
                key={cat.id}
                id={cat.slug}
                className="group relative aspect-[3/4] bg-brand-surface border border-brand-border p-4 sm:p-6 flex flex-col justify-between overflow-hidden"
              >
                <span className="text-[10px] tracking-editorial uppercase text-brand-muted">
                  {brandConfig.shortName}
                </span>
                <div className="space-y-1.5 sm:space-y-2">
                  <h3 className="font-display text-2xl sm:text-3xl leading-tight">{cat.name}</h3>
                  <p className="text-[11px] sm:text-xs text-brand-muted inline-flex items-center gap-1.5 group-hover:translate-x-1 transition-transform">
                    Explore <ArrowRight className="w-3.5 h-3.5" />
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Catalog Container */}
        <section id="catalog" className="border-t border-brand-border bg-brand-surface/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8 sm:mb-10">
              <div>
                <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1.5">
                  Featured Pieces
                </p>
                <h2 className="font-display text-3xl sm:text-4xl">New Season Arrivals</h2>
              </div>
              <span className="text-xs text-brand-muted tabular-nums">
                {featuredProducts.length} published items
              </span>
            </div>

            {featuredProducts.length === 0 ? (
              <div className="bg-brand-canvas border border-brand-border px-6 py-12 sm:p-12 text-center space-y-4">
                <p className="text-[11px] tracking-editorial uppercase text-brand-muted">
                  Ready for Merchandising
                </p>
                <h3 className="font-display text-2xl sm:text-3xl">
                  Your Luxury Storefront Container is Live
                </h3>
                <p className="text-sm text-brand-muted max-w-lg mx-auto leading-relaxed">
                  Products, colorways, lookbook photography, and pricing uploaded in the{" "}
                  <strong className="font-medium text-brand-ink">Merchant Admin Studio</strong> will
                  appear automatically across this web storefront and the mobile app.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {featuredProducts.map((product) => {
                  const firstColorway = product.colorways[0];
                  const lowestPrice = firstColorway?.variants[0]?.priceMinor ?? 0;
                  return (
                    <article key={product.id} className="group space-y-2.5 sm:space-y-3">
                      <div className="aspect-[3/4] w-full bg-brand-surface border border-brand-border overflow-hidden" />
                      <div className="flex items-center gap-1.5 min-h-[16px]">
                        {product.colorways.map((cw) => (
                          <span
                            key={cw.id}
                            title={cw.name}
                            className="w-3.5 h-3.5 rounded-full border border-brand-border shrink-0"
                            style={{ backgroundColor: cw.hexCode }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                        <h3 className="text-xs sm:text-sm font-medium line-clamp-1">
                          {product.title}
                        </h3>
                        <span className="text-xs sm:text-sm text-brand-muted tabular-nums shrink-0">
                          {formatMoney(lowestPrice, brandConfig.commerce.defaultCurrency)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Minimal Luxury Footer */}
      <footer className="border-t border-brand-border bg-brand-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-brand-muted">
          <div className="space-y-1">
            <p className="font-display text-lg tracking-[0.2em] uppercase text-brand-ink">
              {brandName}
            </p>
            <p>
              {brandConfig.contact.city}, {brandConfig.contact.country} ·{" "}
              {brandConfig.contact.email}
            </p>
          </div>
          <p>© {new Date().getFullYear()} {brandName}. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
