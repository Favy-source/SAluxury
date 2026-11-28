"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import type { Product } from "@saluxury/types";
import { useStorefront } from "@/lib/store";

export function ProductCard({ product }: { product: Product }) {
  const [selectedCwIdx, setSelectedCwIdx] = useState(0);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const { addToBag, toggleWishlist, isWishlisted, formatPrice } = useStorefront();

  const activeCw = product.colorways[selectedCwIdx] ?? product.colorways[0];
  const coverImage = activeCw?.media[0]?.url ?? null;
  const variants = activeCw?.variants ?? [];
  const lowestVariant = variants.reduce(
    (min, v) => (!min || v.priceMinor < min.priceMinor ? v : min),
    variants[0]
  );

  const wishlisted = isWishlisted(product.id);
  const isOnSale =
    lowestVariant?.compareAtMinor != null && lowestVariant.compareAtMinor > lowestVariant.priceMinor;
  const displayBadge = product.badge || (isOnSale ? "SALE" : null);

  return (
    <article className="group flex flex-col">
      {/* Aspect-Locked 3:4 Image Box (Guarantees CLS = 0.00) */}
      <div
        className="relative aspect-[3/4] w-full overflow-hidden border border-brand-border/60"
        style={{ backgroundColor: activeCw?.hexCode ?? "#F6F5F3" }}
      >
        <Link href={`/product/${product.slug}`} className="block w-full h-full">
          {coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverImage}
              alt={`${product.title} — ${activeCw?.name ?? ""}`}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-end p-3">
              <span className="text-[10px] tracking-caps uppercase text-white/80">
                3:4 · {activeCw?.name ?? ""}
              </span>
            </div>
          )}
        </Link>

        {/* Top-left Editorial Badge (NEW / ATELIER / SALE / LOW STOCK) */}
        {displayBadge && (
          <span
            className={`absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] tracking-caps uppercase font-medium ${
              displayBadge === "SALE"
                ? "bg-brand-accent text-white"
                : "bg-brand-canvas/95 text-brand-ink"
            }`}
          >
            {displayBadge}
          </span>
        )}

        {/* Top-right Wishlist Heart */}
        <button
          type="button"
          aria-label={wishlisted ? "Remove from saved" : "Save item"}
          onClick={() => toggleWishlist(product.id)}
          className="absolute top-2 right-2 w-9 h-9 inline-flex items-center justify-center text-brand-ink bg-brand-canvas/80 hover:bg-brand-canvas transition-colors"
        >
          <Heart
            className="w-4 h-4"
            strokeWidth={1.6}
            fill={wishlisted ? "currentColor" : "none"}
          />
        </button>

        {/* Bottom-right Quick-Add (+) Button & Size Tray (Overlay = 0 CLS) */}
        {!quickAddOpen ? (
          <button
            type="button"
            aria-label="Quick add size"
            onClick={() => setQuickAddOpen(true)}
            className="absolute bottom-2.5 right-2.5 w-9 h-9 bg-brand-canvas text-brand-ink inline-flex items-center justify-center hover:bg-brand-ink hover:text-brand-onInk transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" strokeWidth={1.8} />
          </button>
        ) : (
          <div className="absolute inset-x-2 bottom-2 bg-brand-canvas/95 backdrop-blur border border-brand-border p-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] tracking-caps uppercase text-brand-muted">
              <span>Quick Add · {activeCw?.name}</span>
              <button type="button" onClick={() => setQuickAddOpen(false)}>
                Close
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.stockQty === 0}
                  onClick={() => {
                    addToBag({
                      variantId: v.id,
                      productId: product.id,
                      productSlug: product.slug,
                      productTitle: product.title,
                      colorwayName: activeCw.name,
                      colorwayHex: activeCw.hexCode,
                      size: v.size,
                      imageUrl: coverImage,
                      unitPriceMinorNgn: v.priceMinor,
                    });
                    setQuickAddOpen(false);
                  }}
                  className="min-w-[34px] h-8 px-2 border border-brand-border text-[11px] hover:border-brand-ink hover:bg-brand-ink hover:text-brand-onInk disabled:opacity-35 disabled:line-through transition-colors"
                >
                  {v.size}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Colorway Swatches (Fixed min-h prevents CLS) */}
      <div className="flex items-center gap-2 pt-3 min-h-[28px]">
        {product.colorways.map((cw, idx) => {
          const active = idx === selectedCwIdx;
          return (
            <button
              key={cw.id}
              type="button"
              title={cw.name}
              aria-label={`Select colour ${cw.name}`}
              onClick={() => {
                setSelectedCwIdx(idx);
                setQuickAddOpen(false);
              }}
              className={`w-4 h-4 rounded-full p-[2px] border transition-colors ${
                active ? "border-brand-ink" : "border-transparent hover:border-brand-muted"
              }`}
            >
              <span
                className="block w-full h-full rounded-full border border-black/10"
                style={{ backgroundColor: cw.hexCode }}
              />
            </button>
          );
        })}
      </div>

      {/* Product Title, Colour Subtitle & Right-Aligned Tabular Price */}
      <div className="pt-1.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/product/${product.slug}`}
            className="text-xs sm:text-[13px] font-medium hover:underline line-clamp-1"
          >
            {product.title}
          </Link>
          <p className="text-[11px] text-brand-muted mt-0.5 truncate">
            {activeCw?.name ?? ""}
            {product.colorways.length > 1 ? ` · ${product.colorways.length} colours` : ""}
          </p>
        </div>

        <div className="text-right shrink-0 tabular-nums text-xs sm:text-[13px]">
          {isOnSale && lowestVariant?.compareAtMinor ? (
            <div className="flex items-center gap-1.5">
              <span className="text-brand-muted line-through text-[11px]">
                {formatPrice(lowestVariant.compareAtMinor)}
              </span>
              <span className="font-medium text-brand-accent">
                {formatPrice(lowestVariant.priceMinor)}
              </span>
            </div>
          ) : (
            <span className="font-medium">
              {lowestVariant ? formatPrice(lowestVariant.priceMinor) : "—"}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
