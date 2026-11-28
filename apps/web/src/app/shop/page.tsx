"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { useCategories, useProducts } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { StorefrontChrome } from "@/components/StorefrontChrome";
import { ProductCard } from "@/components/ProductCard";
import { useStorefront } from "@/lib/store";

const PRICE_RANGES = [
  { id: "under-75k", label: "Under ₦75,000", min: 0, max: 7_500_000 },
  { id: "75k-150k", label: "₦75,000 – ₦150,000", min: 7_500_000, max: 15_000_000 },
  { id: "150k-250k", label: "₦150,000 – ₦250,000", min: 15_000_000, max: 25_000_000 },
  { id: "over-250k", label: "Over ₦250,000", min: 25_000_000, max: undefined },
];

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { wishlistIds } = useStorefront();

  const categoryParam = searchParams.get("category") ?? "";
  const searchParam = searchParams.get("search") ?? "";
  const savedOnly = searchParams.get("saved") === "true";

  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedFabric, setSelectedFabric] = useState("");
  const [selectedPriceId, setSelectedPriceId] = useState("");
  const [sort, setSort] = useState<"featured" | "newest" | "price_asc" | "price_desc">("featured");
  const [limit, setLimit] = useState(12);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeRange = PRICE_RANGES.find((r) => r.id === selectedPriceId);

  const { data: categoriesData } = useCategories(apiClient);
  const { data: productsData, isLoading } = useProducts(apiClient, {
    category: categoryParam || undefined,
    color: selectedColor || undefined,
    size: selectedSize || undefined,
    fabric: selectedFabric || undefined,
    minPrice: activeRange?.min,
    maxPrice: activeRange?.max,
    search: searchParam || undefined,
    sort,
    limit,
  });

  const categories = categoriesData?.items ?? [];
  const activeCategory = categories.find((c) => c.slug === categoryParam);
  const facets = productsData?.facets ?? { colors: [], sizes: [], fabrics: [] };

  const rawItems = productsData?.items ?? [];
  const items = savedOnly ? rawItems.filter((p) => wishlistIds.includes(p.id)) : rawItems;
  const total = savedOnly ? items.length : (productsData?.total ?? 0);

  const activeFilterCount =
    (selectedColor ? 1 : 0) +
    (selectedSize ? 1 : 0) +
    (selectedFabric ? 1 : 0) +
    (selectedPriceId ? 1 : 0);

  function clearAllFilters() {
    setSelectedColor("");
    setSelectedSize("");
    setSelectedFabric("");
    setSelectedPriceId("");
  }

  const filterSidebarContent = (
    <div className="space-y-7 text-xs">
      {/* COLOUR */}
      {facets.colors.length > 0 && (
        <div className="space-y-3">
          <p className="text-[10px] tracking-editorial uppercase text-brand-muted">Colour</p>
          <div className="grid grid-cols-2 gap-2.5">
            {facets.colors.map((c) => {
              const active = selectedColor === c.slug;
              return (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setSelectedColor(active ? "" : c.slug)}
                  className={`flex items-center gap-2 text-left py-1 ${
                    active ? "font-medium text-brand-ink" : "text-brand-muted hover:text-brand-ink"
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full p-[2px] border shrink-0 ${
                      active ? "border-brand-ink" : "border-transparent"
                    }`}
                  >
                    <span
                      className="block w-full h-full rounded-full border border-black/15"
                      style={{ backgroundColor: c.hexCode }}
                    />
                  </span>
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SIZE */}
      {facets.sizes.length > 0 && (
        <div className="space-y-3">
          <p className="text-[10px] tracking-editorial uppercase text-brand-muted">Size</p>
          <div className="grid grid-cols-3 gap-1.5">
            {facets.sizes.map((sz) => {
              const active = selectedSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(active ? "" : sz)}
                  className={`min-h-[38px] border text-xs transition-colors ${
                    active
                      ? "bg-brand-ink text-brand-onInk border-brand-ink font-medium"
                      : "border-brand-border hover:border-brand-ink"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PRICE */}
      <div className="space-y-2.5">
        <p className="text-[10px] tracking-editorial uppercase text-brand-muted">Price</p>
        <div className="space-y-2">
          {PRICE_RANGES.map((r) => {
            const active = selectedPriceId === r.id;
            return (
              <label key={r.id} className="flex items-center gap-2.5 cursor-pointer py-0.5">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => setSelectedPriceId(active ? "" : r.id)}
                  className="w-4 h-4 accent-brand-ink"
                />
                <span className={active ? "font-medium" : "text-brand-ink/80"}>{r.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* FABRIC */}
      {facets.fabrics.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-[10px] tracking-editorial uppercase text-brand-muted">Fabric</p>
          <div className="space-y-2">
            {facets.fabrics.map((f) => {
              const active = selectedFabric === f;
              return (
                <label key={f} className="flex items-center gap-2.5 cursor-pointer py-0.5">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => setSelectedFabric(active ? "" : f)}
                    className="w-4 h-4 accent-brand-ink"
                  />
                  <span className={active ? "font-medium" : "text-brand-ink/80"}>{f}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* Breadcrumb & Header (Matches SA Luxury Mockups Page 4) */}
      <div className="space-y-2">
        <p className="text-[11px] text-brand-muted">
          <Link href="/" className="hover:underline">
            Home
          </Link>{" "}
          / {savedOnly ? "Saved" : activeCategory?.name ?? (searchParam ? `Search: ${searchParam}` : "Shop All")}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-normal">
          {savedOnly ? "Saved Pieces" : activeCategory?.name ?? "Shop Collection"}
        </h1>
        {activeCategory?.description && (
          <p className="text-xs sm:text-sm text-brand-muted max-w-xl">
            {activeCategory.description}
          </p>
        )}
      </div>

      {/* Horizontal Category Pills */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => router.push("/shop")}
            className={`min-h-[38px] px-4 border text-xs whitespace-nowrap transition-colors ${
              !categoryParam && !savedOnly
                ? "bg-brand-ink text-brand-onInk border-brand-ink font-medium"
                : "border-brand-border hover:border-brand-ink"
            }`}
          >
            All pieces
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => router.push(`/shop?category=${encodeURIComponent(cat.slug)}`)}
              className={`min-h-[38px] px-4 border text-xs whitespace-nowrap transition-colors ${
                categoryParam === cat.slug
                  ? "bg-brand-ink text-brand-onInk border-brand-ink font-medium"
                  : "border-brand-border hover:border-brand-ink"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Active Filter Chips + Mobile Filter Trigger + Sort Bar */}
      <div className="border-y border-brand-border py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden min-h-[38px] px-3.5 border border-brand-border inline-flex items-center gap-2 uppercase tracking-caps text-[11px]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
          </button>

          <span className="text-brand-muted tabular-nums">
            {total} {total === 1 ? "product" : "products"}
          </span>

          {selectedColor && (
            <button
              type="button"
              onClick={() => setSelectedColor("")}
              className="px-2.5 py-1 bg-brand-surface border border-brand-border inline-flex items-center gap-1.5"
            >
              {selectedColor} <X className="w-3 h-3" />
            </button>
          )}
          {selectedSize && (
            <button
              type="button"
              onClick={() => setSelectedSize("")}
              className="px-2.5 py-1 bg-brand-surface border border-brand-border inline-flex items-center gap-1.5"
            >
              Size {selectedSize} <X className="w-3 h-3" />
            </button>
          )}
          {selectedFabric && (
            <button
              type="button"
              onClick={() => setSelectedFabric("")}
              className="px-2.5 py-1 bg-brand-surface border border-brand-border inline-flex items-center gap-1.5"
            >
              {selectedFabric} <X className="w-3 h-3" />
            </button>
          )}
          {activeRange && (
            <button
              type="button"
              onClick={() => setSelectedPriceId("")}
              className="px-2.5 py-1 bg-brand-surface border border-brand-border inline-flex items-center gap-1.5"
            >
              {activeRange.label} <X className="w-3 h-3" />
            </button>
          )}
          {activeFilterCount > 0 && (
            <button type="button" onClick={clearAllFilters} className="underline text-brand-muted">
              Clear all
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="plp-sort" className="text-brand-muted">
            Sort
          </label>
          <select
            id="plp-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="min-h-[36px] border border-brand-border bg-brand-canvas px-2.5 text-xs"
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Main Layout: Sticky Left Filter Sidebar (Desktop) + 3-Col Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 pr-4">
          {filterSidebarContent}
        </aside>

        <div className="lg:col-span-9 space-y-10">
          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="space-y-3">
                  <div className="aspect-[3/4] bg-brand-surface animate-pulse" />
                  <div className="h-4 w-3/4 bg-brand-surface animate-pulse" />
                  <div className="h-3 w-1/2 bg-brand-surface animate-pulse" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="border border-brand-border bg-brand-surface/50 p-14 text-center space-y-3">
              <p className="font-display text-3xl">No pieces match this selection</p>
              <p className="text-xs text-brand-muted max-w-md mx-auto">
                {activeFilterCount > 0
                  ? "Try clearing one of your active filters to explore more items."
                  : "Published items uploaded in the Merchant Admin Studio will appear here in real time."}
              </p>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-2 min-h-[42px] px-6 border border-brand-ink text-xs uppercase tracking-caps"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Load More Progress Bar (Matches SA Luxury Mockups Page 5) */}
              <div className="pt-4 flex flex-col items-center gap-3">
                <p className="text-xs text-brand-muted tabular-nums">
                  Showing {items.length} of {total}
                </p>
                <div className="w-48 h-0.5 bg-brand-border overflow-hidden">
                  <div
                    className="h-full bg-brand-ink"
                    style={{ width: `${Math.min(100, Math.round((items.length / Math.max(1, total)) * 100))}%` }}
                  />
                </div>
                {items.length < total && (
                  <button
                    type="button"
                    onClick={() => setLimit((prev) => prev + 12)}
                    className="mt-1 min-h-[44px] px-8 border border-brand-ink text-xs tracking-caps uppercase hover:bg-brand-ink hover:text-brand-onInk transition-colors"
                  >
                    Load more
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom-Sheet Filter Drawer (Fixed Overlay = 0 CLS) */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileFiltersOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-x-0 bottom-0 max-h-[82vh] bg-brand-canvas flex flex-col">
            <div className="px-5 py-4 border-b border-brand-border flex items-center justify-between">
              <span className="text-xs tracking-caps uppercase font-medium">Filter</span>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterSidebarContent}</div>
            <div className="p-4 border-t border-brand-border grid grid-cols-3 gap-3 bg-brand-canvas">
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[46px] border border-brand-border text-xs tracking-caps uppercase"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="col-span-2 min-h-[46px] bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase font-medium tabular-nums"
              >
                Show {total} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <StorefrontChrome>
      <Suspense
        fallback={
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-12">
            <div className="h-96 bg-brand-surface animate-pulse" />
          </div>
        }
      >
        <ShopContent />
      </Suspense>
    </StorefrontChrome>
  );
}
