"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { queryKeys, useAdminProducts } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

const STATUS_TABS = ["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as const;

function ProductsContent() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>("ALL");
  const { data, isLoading } = useAdminProducts(apiClient, statusFilter);
  const products = data?.items ?? [];

  async function handleDelete(id: string, title: string) {
    if (!window.confirm(`Delete "${title}" permanently?`)) return;
    await apiClient.deleteProduct(id);
    await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminOverview });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-brand-border pb-6">
        <div>
          <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1">Catalog</p>
          <h1 className="font-display text-3xl sm:text-4xl">Products</h1>
        </div>
        <Link
          href="/products/new"
          className="min-h-[46px] inline-flex items-center justify-center gap-2 bg-brand-ink text-brand-onInk px-5 py-3 text-xs tracking-caps uppercase font-medium hover:opacity-90"
        >
          <Plus className="w-4 h-4" /> Add Product
        </Link>
      </header>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`min-h-[40px] px-4 text-xs uppercase tracking-caps border transition-colors ${
              statusFilter === tab
                ? "bg-brand-ink text-brand-onInk border-brand-ink"
                : "bg-brand-canvas text-brand-muted border-brand-border hover:text-brand-ink"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 bg-brand-canvas border border-brand-border animate-pulse"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-brand-canvas border border-brand-border p-12 text-center space-y-4">
          <h2 className="font-display text-2xl">No products in this view yet</h2>
          <p className="text-xs text-brand-muted max-w-md mx-auto">
            Add your first clothing item or accessory with color swatches, lookbook photography,
            sizes, and pricing.
          </p>
          <Link
            href="/products/new"
            className="inline-flex items-center gap-2 bg-brand-ink text-brand-onInk px-6 py-3 text-xs uppercase tracking-caps"
          >
            <Plus className="w-4 h-4" /> Add First Product
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((product) => {
            const firstImage = product.colorways[0]?.media[0]?.url;
            const allVariants = product.colorways.flatMap((c) => c.variants);
            const totalStock = allVariants.reduce((sum, v) => sum + v.stockQty, 0);
            const minPrice =
              allVariants.length > 0 ? Math.min(...allVariants.map((v) => v.priceMinor)) : 0;

            return (
              <div
                key={product.id}
                className="bg-brand-canvas border border-brand-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 aspect-[3/4] shrink-0 bg-brand-surface border border-brand-border overflow-hidden">
                    {firstImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={firstImage}
                        alt={product.title}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-medium truncate">{product.title}</h3>
                      <span
                        className={`px-2 py-0.5 text-[10px] uppercase tracking-caps border ${
                          product.status === "PUBLISHED"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                            : "border-brand-border bg-brand-surface text-brand-muted"
                        }`}
                      >
                        {product.status}
                      </span>
                    </div>
                    <p className="text-xs text-brand-muted">
                      {product.category?.name ?? "Uncategorized"} ·{" "}
                      <span className="tabular-nums">
                        {formatMoney(minPrice, brandConfig.commerce.defaultCurrency)}
                      </span>{" "}
                      · <span className="tabular-nums">{totalStock} in stock</span>
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {product.colorways.map((cw) => (
                        <span
                          key={cw.id}
                          title={cw.name}
                          className="w-3.5 h-3.5 rounded-full border border-brand-border"
                          style={{ backgroundColor: cw.hexCode }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <Link
                    href={`/products/${product.id}`}
                    className="min-h-[40px] px-3.5 border border-brand-border inline-flex items-center gap-1.5 text-xs uppercase tracking-caps hover:border-brand-ink"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(product.id, product.title)}
                    className="min-h-[40px] px-3 border border-brand-border text-red-700 hover:bg-red-50 inline-flex items-center justify-center"
                    aria-label={`Delete ${product.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <AdminShell>
      <ProductsContent />
    </AdminShell>
  );
}
