"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Upload, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { Product, ProductStatus, UpsertProductInput } from "@saluxury/types";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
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
  "XS–XXL": ["XS", "S", "M", "L", "XL", "XXL"],
  Numeric: ["6", "8", "10", "12", "14", "16"],
  "One size": ["One Size"],
};

const BADGE_OPTIONS = ["", "NEW", "ATELIER", "SALE", "LOW STOCK"];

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
      name: "Indigo",
      hexCode: "#2E3A59",
      media: [],
      variants: ["XS", "S", "M", "L", "XL", "XXL"].map((size) => ({
        sku: `SAL-ITEM-IND-${size}`,
        size,
        priceNaira: "185000",
        compareAtNaira: "",
        stockQty: "5",
      })),
    },
  ];
}

export function ProductForm({ initialProduct }: { initialProduct?: Product }) {
  const router = useRouter();
  const { data: categoriesData } = useAdminCategories(apiClient);
  const categories = categoriesData?.items ?? [];

  const [title, setTitle] = useState(initialProduct?.title ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [subtitle, setSubtitle] = useState(initialProduct?.subtitle ?? "");
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [fabricType, setFabricType] = useState(initialProduct?.fabricType ?? "");
  const [fabricAndCare, setFabricAndCare] = useState(initialProduct?.fabricAndCare ?? "");
  const [fitAndSizing, setFitAndSizing] = useState(initialProduct?.fitAndSizing ?? "");
  const [badge, setBadge] = useState(initialProduct?.badge ?? "");
  const [metaDescription, setMetaDescription] = useState(initialProduct?.metaDescription ?? "");
  const [status, setStatus] = useState<ProductStatus>(initialProduct?.status ?? "DRAFT");
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId ?? "");
  const [colorways, setColorways] = useState<DraftColorway[]>(() =>
    makeInitialColorways(initialProduct)
  );
  const [activeCwIdx, setActiveCwIdx] = useState(0);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCw = colorways[activeCwIdx] ?? colorways[0];

  function addColorway() {
    const nextIdx = colorways.length;
    setColorways((prev) => [
      ...prev,
      {
        name: "Ivory",
        hexCode: "#EFECE6",
        media: [],
        variants: (prev[0]?.variants ?? []).map((v) => ({
          ...v,
          sku: `SAL-${Date.now().toString(36).slice(-4).toUpperCase()}-${v.size}`,
        })),
      },
    ]);
    setActiveCwIdx(nextIdx);
  }

  function applySizePreset(sizes: string[]) {
    setColorways((prev) =>
      prev.map((cw, idx) => {
        if (idx !== activeCwIdx) return cw;
        const basePrice = cw.variants[0]?.priceNaira || "150000";
        const code =
          (title || "ITEM").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "ITEM";
        const col = cw.name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "CLR";
        return {
          ...cw,
          variants: sizes.map((size) => ({
            sku: `SAL-${code}-${col}-${size.replace(/\s+/g, "").toUpperCase()}`,
            size,
            priceNaira: basePrice,
            compareAtNaira: "",
            stockQty: "5",
          })),
        };
      })
    );
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of files) {
        const uploaded = await apiClient.uploadMedia(file);
        setColorways((prev) =>
          prev.map((cw, idx) =>
            idx === activeCwIdx
              ? {
                  ...cw,
                  media: [...cw.media, { url: uploaded.url, altText: `${title} - ${cw.name}` }],
                }
              : cw
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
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
        slug: slug.trim() || undefined,
        subtitle: subtitle.trim() || null,
        description: description.trim(),
        fabricType: fabricType.trim() || null,
        fabricAndCare: fabricAndCare.trim() || null,
        fitAndSizing: fitAndSizing.trim() || null,
        badge: badge || null,
        metaDescription: metaDescription.trim() || null,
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

  const previewPrice = Number(activeCw?.variants[0]?.priceNaira || 0) * 100;
  const totalActiveUnits = (activeCw?.variants ?? []).reduce(
    (sum, v) => sum + Number(v.stockQty || 0),
    0
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Mockup Page 2 Top Action Bar */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div className="space-y-1 min-w-0">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs text-brand-muted hover:text-brand-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Products / {initialProduct ? "Edit" : "New"}
          </Link>
          <h1 className="text-2xl font-medium truncate">
            {title || (initialProduct ? initialProduct.title : "Untitled piece")}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Status Switcher (Draft | Published | Archived) */}
          <div className="inline-flex border border-brand-border bg-brand-canvas">
            {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`min-h-[38px] px-3 text-xs capitalize transition-colors ${
                  status === s
                    ? "bg-brand-ink text-brand-onInk font-medium"
                    : "text-brand-muted hover:text-brand-ink"
                }`}
              >
                {s.toLowerCase()}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-5 bg-brand-ink text-brand-onInk text-xs font-medium hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </header>

      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">{error}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Basics + Colourways & Galleries + Sizes & Inventory */}
        <div className="xl:col-span-8 space-y-6">
          {/* Basics */}
          <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-medium">Basics</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Title *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Adire Tailored Blazer"
                  className="w-full min-h-[42px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Fabric type (for PLP filter)</label>
                <input
                  value={fabricType}
                  onChange={(e) => setFabricType(e.target.value)}
                  placeholder="e.g. Adire cotton, Aso-oke, Washed linen, Silk"
                  className="w-full min-h-[42px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Story / description *</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell the story behind the silhouette, textile, and finish..."
                className="w-full border border-brand-border p-3 text-sm focus:outline-none focus:border-brand-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Fabric & care</label>
                <textarea
                  rows={2}
                  value={fabricAndCare}
                  onChange={(e) => setFabricAndCare(e.target.value)}
                  placeholder="100% cotton, viscose lining. Dry clean only."
                  className="w-full border border-brand-border p-3 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Fit & sizing</label>
                <textarea
                  rows={2}
                  value={fitAndSizing}
                  onChange={(e) => setFitAndSizing(e.target.value)}
                  placeholder="Relaxed tailored fit — take your usual size."
                  className="w-full border border-brand-border p-3 text-sm focus:outline-none focus:border-brand-ink"
                />
              </div>
            </div>
          </section>

          {/* Colourways & Galleries (Tabbed like Mockup Page 2) */}
          <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-medium">Colourways & galleries</h2>
              <button
                type="button"
                onClick={addColorway}
                className="min-h-[36px] px-3 border border-brand-border text-xs hover:border-brand-ink inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add colourway
              </button>
            </div>

            {/* Colorway Pill Tabs */}
            <div className="flex flex-wrap gap-2">
              {colorways.map((cw, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveCwIdx(idx)}
                  className={`min-h-[38px] px-3.5 border text-xs inline-flex items-center gap-2 transition-colors ${
                    idx === activeCwIdx
                      ? "border-brand-ink bg-brand-canvas font-medium"
                      : "border-brand-border bg-brand-surface/50 text-brand-muted hover:text-brand-ink"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-brand-border"
                    style={{ backgroundColor: cw.hexCode }}
                  />
                  <span>{cw.name || `Colour ${idx + 1}`}</span>
                  <span className="text-[11px] text-brand-muted tabular-nums">
                    {cw.media.length} photos
                  </span>
                </button>
              ))}
            </div>

            {activeCw && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div className="space-y-1">
                    <label className="block text-xs text-brand-muted">Colour name</label>
                    <input
                      required
                      value={activeCw.name}
                      onChange={(e) =>
                        setColorways((prev) =>
                          prev.map((c, i) => (i === activeCwIdx ? { ...c, name: e.target.value } : c))
                        )
                      }
                      className="w-full min-h-[40px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-brand-muted">Swatch hex</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={activeCw.hexCode}
                        onChange={(e) =>
                          setColorways((prev) =>
                            prev.map((c, i) =>
                              i === activeCwIdx ? { ...c, hexCode: e.target.value } : c
                            )
                          )
                        }
                        className="w-10 h-10 border border-brand-border cursor-pointer shrink-0"
                      />
                      <input
                        value={activeCw.hexCode}
                        onChange={(e) =>
                          setColorways((prev) =>
                            prev.map((c, i) =>
                              i === activeCwIdx ? { ...c, hexCode: e.target.value } : c
                            )
                          )
                        }
                        className="w-full min-h-[40px] border border-brand-border px-2.5 text-xs font-mono uppercase"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    {colorways.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setColorways((prev) => prev.filter((_, i) => i !== activeCwIdx));
                          setActiveCwIdx(0);
                        }}
                        className="min-h-[40px] px-3 text-xs text-red-700 hover:bg-red-50 border border-brand-border inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove colourway
                      </button>
                    )}
                  </div>
                </div>

                {/* 3:4 Aspect-Locked Gallery Grid with COVER badge + Dropzone */}
                <div className="space-y-2">
                  <p className="text-[11px] text-brand-muted">
                    First image is the storefront card cover. Recommended 3:4 portrait aspect ratio.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {activeCw.media.map((m, mIdx) => (
                      <div
                        key={`${m.url}-${mIdx}`}
                        className="relative aspect-[3/4] bg-brand-surface border border-brand-border overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.url}
                          alt={m.altText ?? activeCw.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1.5 left-1.5 bg-white/90 text-brand-ink text-[10px] font-medium px-1.5 py-0.5 tabular-nums">
                          {mIdx + 1}
                        </span>
                        {mIdx === 0 && (
                          <span className="absolute bottom-1.5 left-1.5 bg-brand-ink text-white text-[9px] tracking-caps uppercase px-1.5 py-0.5">
                            COVER
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Remove photo"
                          onClick={() =>
                            setColorways((prev) =>
                              prev.map((c, i) =>
                                i === activeCwIdx
                                  ? { ...c, media: c.media.filter((_, k) => k !== mIdx) }
                                  : c
                              )
                            )
                          }
                          className="absolute top-1.5 right-1.5 bg-black/75 text-white p-1"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    <label className="aspect-[3/4] border border-dashed border-brand-border bg-brand-surface/50 hover:border-brand-ink flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-brand-muted" />
                      <span className="text-[11px] text-brand-muted">
                        {uploading ? "Uploading..." : "Drop images or browse"}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Sizes & Inventory Table (matches Mockup Page 2) */}
          {activeCw && (
            <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-medium">Sizes & inventory · {activeCw.name}</h2>
                <div className="inline-flex border border-brand-border">
                  {Object.entries(SIZE_PRESETS).map(([label, sizes]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applySizePreset(sizes)}
                      className="px-3 py-1.5 text-xs hover:bg-brand-ink hover:text-brand-onInk transition-colors border-r last:border-r-0 border-brand-border"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-brand-border text-brand-muted">
                    <tr>
                      <th className="py-2 pr-2 font-normal">Size</th>
                      <th className="py-2 px-2 font-normal">SKU</th>
                      <th className="py-2 px-2 font-normal">Stock</th>
                      <th className="py-2 px-2 font-normal">Price (₦)</th>
                      <th className="py-2 px-2 font-normal">Compare-at (₦)</th>
                      <th className="py-2 pl-2 font-normal" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {activeCw.variants.map((v, vIdx) => {
                      const isZero = Number(v.stockQty || 0) === 0;
                      return (
                        <tr key={vIdx}>
                          <td className="py-2 pr-2">
                            <input
                              required
                              value={v.size}
                              onChange={(e) =>
                                setColorways((prev) =>
                                  prev.map((c, i) =>
                                    i === activeCwIdx
                                      ? {
                                          ...c,
                                          variants: c.variants.map((vr, k) =>
                                            k === vIdx ? { ...vr, size: e.target.value } : vr
                                          ),
                                        }
                                      : c
                                  )
                                )
                              }
                              className="w-20 min-h-[38px] border border-brand-border px-2 text-xs font-medium"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              required
                              value={v.sku}
                              onChange={(e) =>
                                setColorways((prev) =>
                                  prev.map((c, i) =>
                                    i === activeCwIdx
                                      ? {
                                          ...c,
                                          variants: c.variants.map((vr, k) =>
                                            k === vIdx ? { ...vr, sku: e.target.value } : vr
                                          ),
                                        }
                                      : c
                                  )
                                )
                              }
                              className="w-36 min-h-[38px] border border-brand-border px-2 text-xs font-mono text-brand-muted"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              required
                              type="number"
                              min={0}
                              value={v.stockQty}
                              onChange={(e) =>
                                setColorways((prev) =>
                                  prev.map((c, i) =>
                                    i === activeCwIdx
                                      ? {
                                          ...c,
                                          variants: c.variants.map((vr, k) =>
                                            k === vIdx ? { ...vr, stockQty: e.target.value } : vr
                                          ),
                                        }
                                      : c
                                  )
                                )
                              }
                              className={`w-20 min-h-[38px] border px-2 text-xs tabular-nums ${
                                isZero
                                  ? "border-brand-accent text-brand-accent bg-red-50/40"
                                  : "border-brand-border"
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              required
                              type="number"
                              min={0}
                              value={v.priceNaira}
                              onChange={(e) =>
                                setColorways((prev) =>
                                  prev.map((c, i) =>
                                    i === activeCwIdx
                                      ? {
                                          ...c,
                                          variants: c.variants.map((vr, k) =>
                                            k === vIdx ? { ...vr, priceNaira: e.target.value } : vr
                                          ),
                                        }
                                      : c
                                  )
                                )
                              }
                              className="w-28 min-h-[38px] border border-brand-border px-2 text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              value={v.compareAtNaira}
                              onChange={(e) =>
                                setColorways((prev) =>
                                  prev.map((c, i) =>
                                    i === activeCwIdx
                                      ? {
                                          ...c,
                                          variants: c.variants.map((vr, k) =>
                                            k === vIdx
                                              ? { ...vr, compareAtNaira: e.target.value }
                                              : vr
                                          ),
                                        }
                                      : c
                                  )
                                )
                              }
                              placeholder="—"
                              className="w-28 min-h-[38px] border border-brand-border px-2 text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2 pl-2">
                            <button
                              type="button"
                              disabled={activeCw.variants.length <= 1}
                              onClick={() =>
                                setColorways((prev) =>
                                  prev.map((c, i) =>
                                    i === activeCwIdx
                                      ? { ...c, variants: c.variants.filter((_, k) => k !== vIdx) }
                                      : c
                                  )
                                )
                              }
                              className="p-2 text-brand-muted hover:text-red-700 disabled:opacity-30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-brand-muted">
                <span>
                  {totalActiveUnits} units across {activeCw.variants.length} SKUs · stock
                  highlighted red is 0
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setColorways((prev) =>
                      prev.map((c, i) =>
                        i === activeCwIdx
                          ? {
                              ...c,
                              variants: [
                                ...c.variants,
                                {
                                  sku: `SAL-${Date.now().toString(36).slice(-4).toUpperCase()}-SZ`,
                                  size: "XL",
                                  priceNaira: c.variants[0]?.priceNaira ?? "150000",
                                  compareAtNaira: "",
                                  stockQty: "5",
                                },
                              ],
                            }
                          : c
                      )
                    )
                  }
                  className="text-brand-ink font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add size row
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right 4 Columns: Visibility, Organisation, Live Card Preview & Search Listing */}
        <div className="xl:col-span-4 space-y-5">
          <section className="bg-brand-canvas border border-brand-border p-5 space-y-2">
            <h2 className="text-sm font-medium">Visibility</h2>
            <p className="text-xs text-brand-muted leading-relaxed">
              {status === "PUBLISHED"
                ? "Published — live on the web storefront and mobile app. Changes sync as soon as you save."
                : status === "DRAFT"
                  ? "Draft — hidden from shoppers until published."
                  : "Archived — removed from active collections."}
            </p>
            <label className="flex items-center gap-2.5 pt-2 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 accent-brand-ink"
              />
              <span>Show in New Arrivals & Featured rails</span>
            </label>
          </section>

          <section className="bg-brand-canvas border border-brand-border p-5 space-y-4">
            <h2 className="text-sm font-medium">Organisation</h2>
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[40px] border border-brand-border px-3 text-xs bg-brand-canvas"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Badge</label>
              <select
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className="w-full min-h-[40px] border border-brand-border px-3 text-xs bg-brand-canvas"
              >
                {BADGE_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b || "None"}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Subtitle / Collection label</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. THE HARMATTAN EDIT"
                className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
              />
            </div>
          </section>

          {/* Live Card Preview (matches Mockup Page 2) */}
          <section className="bg-brand-canvas border border-brand-border p-5 space-y-3">
            <h2 className="text-sm font-medium">Card preview</h2>
            <div className="max-w-[220px] space-y-2">
              <div
                className="relative aspect-[3/4] w-full border border-brand-border overflow-hidden"
                style={{ backgroundColor: activeCw?.hexCode ?? "#F6F5F3" }}
              >
                {activeCw?.media[0]?.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeCw.media[0].url}
                    alt={title || "Preview"}
                    className="w-full h-full object-cover"
                  />
                ) : null}
                {badge && (
                  <span className="absolute top-2 left-2 bg-white px-2 py-0.5 text-[10px] tracking-caps uppercase font-medium">
                    {badge}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium truncate">{title || "Product title"}</p>
              <p className="text-xs text-brand-muted tabular-nums">
                {activeCw?.name ?? "Colour"} ·{" "}
                {formatMoney(previewPrice, brandConfig.commerce.defaultCurrency)}
              </p>
            </div>
          </section>

          <section className="bg-brand-canvas border border-brand-border p-5 space-y-3">
            <h2 className="text-sm font-medium">Search listing</h2>
            <div className="space-y-1">
              <label className="block text-xs text-brand-muted">URL handle</label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated-from-title"
                className="w-full min-h-[38px] border border-brand-border px-3 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-brand-muted">Meta description</label>
              <textarea
                rows={3}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="Concise SEO summary shown in Google search results..."
                className="w-full border border-brand-border p-2.5 text-xs"
              />
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
