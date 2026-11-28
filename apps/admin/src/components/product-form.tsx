"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Upload, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { Product, ProductStatus, UpsertProductInput } from "@saluxury/types";
import { brandConfig } from "@saluxury/brand-config";
import { useAdminCategories } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";

interface DraftVariant {
  sku: string;
  size: string;
  priceNaira: string;
  compareAtNaira: string;
  stockQty: string;
}

interface DraftColorway {
  name: string;
  hexCode: string;
  media: Array<{ url: string; altText?: string | null }>;
  variants: DraftVariant[];
}

const SIZE_PRESETS: Record<string, string[]> = {
  "Apparel (XS–XL)": ["XS", "S", "M", "L", "XL"],
  "Mens (S–XXL)": ["S", "M", "L", "XL", "XXL"],
  "One Size": ["One Size"],
};

function makeInitialColorways(product?: Product): DraftColorway[] {
  if (product && product.colorways.length > 0) {
    return product.colorways.map((cw) => ({
      name: cw.name,
      hexCode: cw.hexCode,
      media: cw.media.map((m) => ({ url: m.url, altText: m.altText })),
      variants: cw.variants.map((v) => ({
        sku: v.sku,
        size: v.size,
        priceNaira: String(v.priceMinor / 100),
        compareAtNaira: v.compareAtMinor ? String(v.compareAtMinor / 100) : "",
        stockQty: String(v.stockQty),
      })),
    }));
  }

  return [
    {
      name: "Obsidian Black",
      hexCode: "#141414",
      media: [],
      variants: [
        { sku: "SAL-ITEM-BLK-S", size: "S", priceNaira: "85000", compareAtNaira: "", stockQty: "10" },
        { sku: "SAL-ITEM-BLK-M", size: "M", priceNaira: "85000", compareAtNaira: "", stockQty: "10" },
        { sku: "SAL-ITEM-BLK-L", size: "L", priceNaira: "85000", compareAtNaira: "", stockQty: "10" },
      ],
    },
  ];
}

export function ProductForm({ initialProduct }: { initialProduct?: Product }) {
  const router = useRouter();
  const { data: categoriesData } = useAdminCategories(apiClient);
  const categories = categoriesData?.items ?? [];

  const [title, setTitle] = useState(initialProduct?.title ?? "");
  const [subtitle, setSubtitle] = useState(initialProduct?.subtitle ?? "");
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [fabricAndCare, setFabricAndCare] = useState(initialProduct?.fabricAndCare ?? "");
  const [fitAndSizing, setFitAndSizing] = useState(initialProduct?.fitAndSizing ?? "");
  const [status, setStatus] = useState<ProductStatus>(initialProduct?.status ?? "DRAFT");
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId ?? "");
  const [colorways, setColorways] = useState<DraftColorway[]>(() =>
    makeInitialColorways(initialProduct)
  );

  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addColorway() {
    setColorways((prev) => [
      ...prev,
      {
        name: "Warm Sand",
        hexCode: "#C8BBA8",
        media: [],
        variants: [
          {
            sku: `SAL-${Date.now().toString(36).slice(-4).toUpperCase()}-M`,
            size: "M",
            priceNaira: prev[0]?.variants[0]?.priceNaira ?? "85000",
            compareAtNaira: "",
            stockQty: "10",
          },
        ],
      },
    ]);
  }

  function applySizePreset(cwIdx: number, sizes: string[]) {
    setColorways((prev) =>
      prev.map((cw, idx) => {
        if (idx !== cwIdx) return cw;
        const basePrice = cw.variants[0]?.priceNaira || "85000";
        const code = (title || "ITEM").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "ITEM";
        const col = cw.name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "CLR";
        return {
          ...cw,
          variants: sizes.map((size) => ({
            sku: `SAL-${code}-${col}-${size.replace(/\s+/g, "").toUpperCase()}`,
            size,
            priceNaira: basePrice,
            compareAtNaira: "",
            stockQty: "10",
          })),
        };
      })
    );
  }

  async function handleFileUpload(cwIdx: number, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingIdx(cwIdx);
    try {
      const uploaded = await apiClient.uploadMedia(file);
      setColorways((prev) =>
        prev.map((cw, idx) =>
          idx === cwIdx
            ? { ...cw, media: [...cw.media, { url: uploaded.url, altText: `${title} - ${cw.name}` }] }
            : cw
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingIdx(null);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload: UpsertProductInput = {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        description: description.trim(),
        fabricAndCare: fabricAndCare.trim() || null,
        fitAndSizing: fitAndSizing.trim() || null,
        status,
        featured,
        categoryId: categoryId || null,
        colorways: colorways.map((cw, cwIdx) => ({
          name: cw.name.trim(),
          hexCode: cw.hexCode,
          sortOrder: cwIdx,
          media: cw.media.map((m, mIdx) => ({
            url: m.url,
            altText: m.altText ?? `${title} - ${cw.name}`,
            sortOrder: mIdx,
          })),
          variants: cw.variants.map((v) => ({
            sku: v.sku.trim(),
            size: v.size.trim(),
            priceMinor: Math.round(Number(v.priceNaira || 0) * 100),
            compareAtMinor: v.compareAtNaira ? Math.round(Number(v.compareAtNaira) * 100) : null,
            stockQty: Math.max(0, Math.floor(Number(v.stockQty || 0))),
          })),
        })),
      };

      if (initialProduct) {
        await apiClient.updateProduct(initialProduct.id, payload);
      } else {
        await apiClient.createProduct(payload);
      }

      router.push("/products");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div className="space-y-1">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-caps text-brand-muted hover:text-brand-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Products
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl">
            {initialProduct ? `Edit: ${initialProduct.title}` : "Add New Piece"}
          </h1>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-6 bg-brand-ink text-brand-onInk text-xs uppercase tracking-caps font-medium hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Saving..." : initialProduct ? "Save Changes" : "Publish / Save Piece"}
        </button>
      </div>

      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">{error}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Editorial & Colorways Column */}
        <div className="xl:col-span-8 space-y-6">
          <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
              Product Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Product Title *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sculpt High-Rise Contour Legging"
                  className="w-full min-h-[44px] border border-brand-border px-3.5 py-2 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Short Subtitle</label>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Buttery matte four-way stretch"
                  className="w-full min-h-[44px] border border-brand-border px-3.5 py-2 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Editorial Description *</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe silhouette, feel, craftsmanship, and styling..."
                className="w-full border border-brand-border p-3.5 text-sm focus:outline-none focus:border-brand-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Fabric & Care</label>
                <textarea
                  rows={2}
                  value={fabricAndCare}
                  onChange={(e) => setFabricAndCare(e.target.value)}
                  placeholder="e.g. 78% Nylon, 22% Lycra. Cold wash."
                  className="w-full border border-brand-border p-3 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Fit & Sizing Notes</label>
                <textarea
                  rows={2}
                  value={fitAndSizing}
                  onChange={(e) => setFitAndSizing(e.target.value)}
                  placeholder="e.g. True to size. Model wears S."
                  className="w-full border border-brand-border p-3 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
            </div>
          </section>

          {/* Colorways, Galleries & Size Matrix */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
                Colorways, Photos & Size Inventory ({brandConfig.commerce.defaultCurrency})
              </h2>
              <button
                type="button"
                onClick={addColorway}
                className="min-h-[40px] inline-flex items-center gap-1.5 border border-brand-ink px-3.5 py-2 text-xs uppercase tracking-caps hover:bg-brand-ink hover:text-brand-onInk transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Colorway
              </button>
            </div>

            {colorways.map((cw, cwIdx) => (
              <div
                key={cwIdx}
                className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="color"
                      value={cw.hexCode}
                      onChange={(e) =>
                        setColorways((prev) =>
                          prev.map((item, idx) =>
                            idx === cwIdx ? { ...item, hexCode: e.target.value } : item
                          )
                        )
                      }
                      aria-label="Colorway swatch"
                      className="w-10 h-10 border border-brand-border cursor-pointer bg-transparent"
                    />
                    <input
                      required
                      value={cw.name}
                      onChange={(e) =>
                        setColorways((prev) =>
                          prev.map((item, idx) =>
                            idx === cwIdx ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Color name (e.g. Obsidian)"
                      className="min-h-[42px] border border-brand-border px-3 py-2 text-sm"
                    />
                    <span className="text-xs text-brand-muted font-mono uppercase">
                      {cw.hexCode}
                    </span>
                  </div>

                  {colorways.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setColorways((prev) => prev.filter((_, idx) => idx !== cwIdx))
                      }
                      className="min-h-[40px] px-3 text-xs text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>

                {/* Colorway Photo Gallery (aspect-[3/4] locked = zero CLS) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-brand-muted">
                      Colorway Photos ({cw.media.length})
                    </p>
                    <label className="min-h-[40px] inline-flex items-center gap-2 border border-brand-border px-3.5 py-2 text-xs uppercase tracking-caps cursor-pointer hover:border-brand-ink">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingIdx === cwIdx ? "Uploading..." : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => handleFileUpload(cwIdx, e)}
                      />
                    </label>
                  </div>

                  {cw.media.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                      {cw.media.map((m, mIdx) => (
                        <div
                          key={`${m.url}-${mIdx}`}
                          className="relative aspect-[3/4] bg-brand-surface border border-brand-border overflow-hidden group"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.url}
                            alt={m.altText ?? cw.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Remove photo"
                            onClick={() =>
                              setColorways((prev) =>
                                prev.map((item, idx) =>
                                  idx === cwIdx
                                    ? { ...item, media: item.media.filter((_, i) => i !== mIdx) }
                                    : item
                                )
                              )
                            }
                            className="absolute top-1.5 right-1.5 bg-black/75 text-white p-1.5 opacity-90 hover:opacity-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Size Presets */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-brand-muted">Sizes, Pricing (₦) & Stock</p>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(SIZE_PRESETS).map(([label, sizes]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => applySizePreset(cwIdx, sizes)}
                          className="px-2.5 py-1 text-[11px] border border-brand-border hover:border-brand-ink bg-brand-surface"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {cw.variants.map((v, vIdx) => (
                      <div
                        key={vIdx}
                        className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center border border-brand-border/70 p-2.5 bg-brand-surface/40"
                      >
                        <input
                          required
                          value={v.size}
                          onChange={(e) =>
                            setColorways((prev) =>
                              prev.map((item, idx) =>
                                idx === cwIdx
                                  ? {
                                      ...item,
                                      variants: item.variants.map((vr, i) =>
                                        i === vIdx ? { ...vr, size: e.target.value } : vr
                                      ),
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder="Size"
                          className="sm:col-span-2 min-h-[40px] border border-brand-border bg-brand-canvas px-2.5 text-xs"
                        />
                        <input
                          required
                          value={v.sku}
                          onChange={(e) =>
                            setColorways((prev) =>
                              prev.map((item, idx) =>
                                idx === cwIdx
                                  ? {
                                      ...item,
                                      variants: item.variants.map((vr, i) =>
                                        i === vIdx ? { ...vr, sku: e.target.value } : vr
                                      ),
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder="SKU"
                          className="sm:col-span-3 min-h-[40px] border border-brand-border bg-brand-canvas px-2.5 text-xs font-mono"
                        />
                        <input
                          required
                          type="number"
                          min={0}
                          value={v.priceNaira}
                          onChange={(e) =>
                            setColorways((prev) =>
                              prev.map((item, idx) =>
                                idx === cwIdx
                                  ? {
                                      ...item,
                                      variants: item.variants.map((vr, i) =>
                                        i === vIdx ? { ...vr, priceNaira: e.target.value } : vr
                                      ),
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder="Price (₦)"
                          className="sm:col-span-3 min-h-[40px] border border-brand-border bg-brand-canvas px-2.5 text-xs tabular-nums"
                        />
                        <input
                          required
                          type="number"
                          min={0}
                          value={v.stockQty}
                          onChange={(e) =>
                            setColorways((prev) =>
                              prev.map((item, idx) =>
                                idx === cwIdx
                                  ? {
                                      ...item,
                                      variants: item.variants.map((vr, i) =>
                                        i === vIdx ? { ...vr, stockQty: e.target.value } : vr
                                      ),
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder="Stock"
                          className="sm:col-span-3 min-h-[40px] border border-brand-border bg-brand-canvas px-2.5 text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={cw.variants.length <= 1}
                          onClick={() =>
                            setColorways((prev) =>
                              prev.map((item, idx) =>
                                idx === cwIdx
                                  ? {
                                      ...item,
                                      variants: item.variants.filter((_, i) => i !== vIdx),
                                    }
                                  : item
                              )
                            )
                          }
                          className="sm:col-span-1 min-h-[40px] inline-flex items-center justify-center text-brand-muted hover:text-red-700 disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setColorways((prev) =>
                        prev.map((item, idx) =>
                          idx === cwIdx
                            ? {
                                ...item,
                                variants: [
                                  ...item.variants,
                                  {
                                    sku: `SAL-${Date.now().toString(36).slice(-4).toUpperCase()}-SZ`,
                                    size: "XL",
                                    priceNaira: item.variants[0]?.priceNaira ?? "85000",
                                    compareAtNaira: "",
                                    stockQty: "10",
                                  },
                                ],
                              }
                            : item
                        )
                      )
                    }
                    className="text-xs uppercase tracking-caps text-brand-muted hover:text-brand-ink inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Size Row
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>

        {/* Right Publishing Sidebar */}
        <div className="xl:col-span-4 space-y-5">
          <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
              Publishing & Merchandising
            </h2>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Visibility Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
                className="w-full min-h-[44px] border border-brand-border px-3 text-sm bg-brand-canvas"
              >
                <option value="DRAFT">Draft (Hidden from customers)</option>
                <option value="PUBLISHED">Published (Live on Web & Mobile)</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Department / Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[44px] border border-brand-border px-3 text-sm bg-brand-canvas"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-3 pt-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-brand-ink"
              />
              <span className="text-sm">Feature on Homepage New Arrivals</span>
            </label>
          </section>
        </div>
      </div>
    </form>
  );
}
