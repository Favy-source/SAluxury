"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Heart,
  MessageCircle,
  Truck,
  Store,
  RefreshCw,
  Plus,
  Minus,
  X,
} from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import { useProductBySlug, useProducts, useStorefrontConfig } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { StorefrontChrome } from "@/components/StorefrontChrome";
import { ProductCard } from "@/components/ProductCard";
import { useStorefront } from "@/lib/store";

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { data: product, isLoading } = useProductBySlug(apiClient, params.slug);
  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: relatedData } = useProducts(apiClient, { limit: 4 });
  const { addToBag, toggleWishlist, isWishlisted, formatPrice } = useStorefront();

  const [selectedCwIdx, setSelectedCwIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [openAccordion, setOpenAccordion] = useState<string>("story");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  if (isLoading) {
    return (
      <StorefrontChrome>
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-[3/4] bg-brand-surface animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-5 h-[520px] bg-brand-surface animate-pulse" />
        </div>
      </StorefrontChrome>
    );
  }

  if (!product) {
    return (
      <StorefrontChrome>
        <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
          <h1 className="font-display text-4xl">Piece not found</h1>
          <p className="text-xs text-brand-muted">
            This item may have been archived or moved to another collection.
          </p>
          <Link
            href="/shop"
            className="inline-flex items-center justify-center min-h-[44px] px-7 bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase"
          >
            Back to Shop
          </Link>
        </div>
      </StorefrontChrome>
    );
  }

  const activeCw = product.colorways[selectedCwIdx] ?? product.colorways[0];
  const media = activeCw?.media ?? [];
  const variants = activeCw?.variants ?? [];
  const selectedVariant =
    variants.find((v) => v.size === selectedSize) ??
    variants.find((v) => v.stockQty > 0) ??
    variants[0];

  const wishlisted = isWishlisted(product.id);
  const whatsappClean = (
    storeConfig?.whatsappNumber ?? brandConfig.contact.whatsappNumber
  ).replace(/[^0-9]/g, "");
  const whatsappUrl = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    `Hello ${brandConfig.name}, I would like styling/sizing advice on "${product.title}" (${activeCw?.name ?? ""}).`
  )}`;

  const related = (relatedData?.items ?? []).filter((p) => p.id !== product.id).slice(0, 4);

  const accordions = [
    { id: "story", title: "THE STORY", body: product.description },
    {
      id: "fabric",
      title: "FABRIC & CARE",
      body: product.fabricAndCare || "Crafted with luxury textiles. Dry clean or gentle cold wash.",
    },
    {
      id: "fit",
      title: "FIT & SIZING",
      body: product.fitAndSizing || "True to size. Contact our WhatsApp stylists for exact measurements.",
    },
    {
      id: "delivery",
      title: "DELIVERY & RETURNS",
      body: "Same-day Lagos Island express on orders placed by 2pm. Nationwide courier & DHL International available at checkout. Exchanges accepted within 14 days.",
    },
  ];

  return (
    <StorefrontChrome>
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-16">
        {/* Breadcrumb */}
        <p className="text-[11px] text-brand-muted">
          <Link href="/" className="hover:underline">
            Home
          </Link>
          {product.category && (
            <>
              {" "}
              /{" "}
              <Link
                href={`/shop?category=${encodeURIComponent(product.category.slug)}`}
                className="hover:underline"
              >
                {product.category.name}
              </Link>
            </>
          )}{" "}
          / <span className="text-brand-ink">{product.title}</span>
        </p>

        {/* Main PDP Grid: Left 2x2 Gallery + Right Sticky Buy Panel (Matches Mockup Page 6) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Gallery: Swipeable horizontal snap on mobile, 2x2 Editorial Grid on desktop */}
          <div className="lg:col-span-7">
            {media.length > 0 ? (
              <div className="flex lg:grid lg:grid-cols-2 gap-3 overflow-x-auto lg:overflow-visible snap-x snap-mandatory">
                {media.map((m, idx) => (
                  <div
                    key={m.id}
                    className="w-[86vw] sm:w-[70vw] lg:w-full shrink-0 snap-center aspect-[3/4] bg-brand-surface border border-brand-border/50 overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.url}
                      alt={m.altText ?? `${product.title} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div
                className="aspect-[3/4] w-full flex items-end p-6 text-white/80 text-xs uppercase tracking-caps"
                style={{ backgroundColor: activeCw?.hexCode ?? "#2E3A59" }}
              >
                3:4 · {activeCw?.name}
              </div>
            )}
          </div>

          {/* Right Sticky Buy Column */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div className="space-y-2">
              {product.subtitle && (
                <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
                  {product.subtitle}
                </p>
              )}
              <h1 className="font-display text-3xl sm:text-4xl font-normal">{product.title}</h1>
              <div className="flex items-baseline gap-2.5 pt-1 tabular-nums">
                {selectedVariant?.compareAtMinor &&
                selectedVariant.compareAtMinor > selectedVariant.priceMinor ? (
                  <>
                    <span className="text-sm text-brand-muted line-through">
                      {formatPrice(selectedVariant.compareAtMinor)}
                    </span>
                    <span className="text-lg font-medium text-brand-accent">
                      {formatPrice(selectedVariant.priceMinor)}
                    </span>
                  </>
                ) : (
                  <span className="text-lg font-medium">
                    {selectedVariant ? formatPrice(selectedVariant.priceMinor) : "—"}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-brand-muted">
                Duties included for {brandConfig.contact.country} · Secure Paystack &amp; Stripe
                checkout
              </p>
            </div>

            {/* Colour Swatches */}
            <div className="space-y-2.5">
              <p className="text-xs">
                <span className="text-brand-muted">Colour:</span>{" "}
                <span className="font-medium">{activeCw?.name}</span>
              </p>
              <div className="flex items-center gap-2.5">
                {product.colorways.map((cw, idx) => {
                  const active = idx === selectedCwIdx;
                  return (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() => {
                        setSelectedCwIdx(idx);
                        setSelectedSize("");
                      }}
                      aria-label={`Select ${cw.name}`}
                      className={`w-7 h-7 rounded-full p-[3px] border transition-colors ${
                        active ? "border-brand-ink" : "border-transparent hover:border-brand-muted"
                      }`}
                    >
                      <span
                        className="block w-full h-full rounded-full border border-black/15"
                        style={{ backgroundColor: cw.hexCode }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector + Size Guide Modal Trigger */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span>
                  <span className="text-brand-muted">Size:</span>{" "}
                  <span className="font-medium">{selectedSize || selectedVariant?.size || "Select"}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="underline text-brand-muted hover:text-brand-ink"
                >
                  Size guide
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {variants.map((v) => {
                  const active = (selectedSize || selectedVariant?.size) === v.size;
                  const out = v.stockQty === 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={out}
                      onClick={() => setSelectedSize(v.size)}
                      className={`min-h-[42px] border text-xs transition-colors ${
                        active && !out
                          ? "bg-brand-ink text-brand-onInk border-brand-ink font-medium"
                          : out
                            ? "border-brand-border text-brand-muted/40 line-through cursor-not-allowed"
                            : "border-brand-border hover:border-brand-ink"
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>

              {selectedVariant && selectedVariant.stockQty > 0 && selectedVariant.stockQty <= 3 && (
                <p className="text-xs text-brand-accent font-medium">
                  Only {selectedVariant.stockQty} left in {selectedVariant.size}
                </p>
              )}
            </div>

            {/* Primary Add to Bag + Wishlist + Ask Stylist on WhatsApp */}
            <div className="space-y-3">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={!selectedVariant || selectedVariant.stockQty === 0}
                  onClick={() => {
                    if (!selectedVariant || !activeCw) return;
                    addToBag({
                      variantId: selectedVariant.id,
                      productId: product.id,
                      productSlug: product.slug,
                      productTitle: product.title,
                      colorwayName: activeCw.name,
                      colorwayHex: activeCw.hexCode,
                      size: selectedVariant.size,
                      imageUrl: media[0]?.url ?? null,
                      unitPriceMinorNgn: selectedVariant.priceMinor,
                    });
                  }}
                  className="flex-1 min-h-[48px] bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase font-medium hover:opacity-90 disabled:opacity-40"
                >
                  {selectedVariant && selectedVariant.stockQty > 0 ? "Add to Bag" : "Out of Stock"}
                </button>
                <button
                  type="button"
                  aria-label="Toggle wishlist"
                  onClick={() => toggleWishlist(product.id)}
                  className="w-12 min-h-[48px] border border-brand-border inline-flex items-center justify-center hover:border-brand-ink"
                >
                  <Heart
                    className="w-4 h-4"
                    strokeWidth={1.6}
                    fill={wishlisted ? "currentColor" : "none"}
                  />
                </button>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full min-h-[46px] border border-brand-ink text-brand-ink text-xs tracking-caps uppercase font-medium inline-flex items-center justify-center gap-2 hover:bg-brand-surface transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Ask a Stylist on WhatsApp
              </a>
            </div>

            {/* 3 Luxury Service Highlights */}
            <div className="py-4 border-y border-brand-border space-y-2.5 text-xs text-brand-muted">
              <p className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-brand-ink shrink-0" strokeWidth={1.5} />
                Lagos Island Express — order by 2pm for same-day delivery
              </p>
              <p className="flex items-center gap-2.5">
                <Store className="w-4 h-4 text-brand-ink shrink-0" strokeWidth={1.5} />
                Complimentary boutique pickup in {brandConfig.contact.city}
              </p>
              <p className="flex items-center gap-2.5">
                <RefreshCw className="w-4 h-4 text-brand-ink shrink-0" strokeWidth={1.5} />
                Exchanges within 14 days
              </p>
            </div>

            {/* Expandable Story / Fabric / Fit / Delivery Accordions */}
            <div className="divide-y divide-brand-border">
              {accordions.map((acc) => {
                const open = openAccordion === acc.id;
                return (
                  <div key={acc.id}>
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(open ? "" : acc.id)}
                      className="w-full py-4 flex items-center justify-between text-[11px] tracking-editorial uppercase font-medium"
                    >
                      <span>{acc.title}</span>
                      {open ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                    {open && (
                      <p className="pb-4 text-xs text-brand-muted leading-relaxed whitespace-pre-line">
                        {acc.body}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Complete the Look */}
        {related.length > 0 && (
          <section className="pt-8 border-t border-brand-border space-y-8">
            <h2 className="font-display text-3xl font-normal">Complete the look</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Size Guide Modal (Fixed Overlay = 0 CLS) */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSizeGuideOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg bg-brand-canvas border border-brand-border p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-brand-border pb-3">
              <h2 className="font-display text-2xl">Size Guide</h2>
              <button
                type="button"
                aria-label="Close size guide"
                onClick={() => setSizeGuideOpen(false)}
                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead className="border-b border-brand-border text-brand-muted">
                  <tr>
                    <th className="py-2">Size</th>
                    <th className="py-2">UK</th>
                    <th className="py-2">Chest (cm)</th>
                    <th className="py-2">Waist (cm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60 tabular-nums">
                  {[
                    ["XS", "6", "80–84", "62–66"],
                    ["S", "8", "84–88", "66–70"],
                    ["M", "10–12", "88–94", "70–76"],
                    ["L", "14", "94–100", "76–82"],
                    ["XL", "16", "100–106", "82–88"],
                    ["XXL", "18", "106–112", "88–94"],
                  ].map(([sz, uk, chest, waist]) => (
                    <tr key={sz}>
                      <td className="py-2 font-medium">{sz}</td>
                      <td className="py-2 text-brand-muted">{uk}</td>
                      <td className="py-2 text-brand-muted">{chest}</td>
                      <td className="py-2 text-brand-muted">{waist}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </StorefrontChrome>
  );
}
