"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Upload } from "lucide-react";
import { queryKeys, useAdminCategories, useAdminCollections } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function CategoriesAndCollectionsContent() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"categories" | "collections">("categories");

  const { data: catsData, isLoading: catsLoading } = useAdminCategories(apiClient);
  const { data: colsData, isLoading: colsLoading } = useAdminCollections(apiClient);
  const categories = catsData?.items ?? [];
  const collections = colsData?.items ?? [];

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await apiClient.uploadMedia(file);
      setImageUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (activeTab === "categories") {
        await apiClient.createCategory({
          name: name.trim(),
          description: description.trim() || null,
          imageUrl: imageUrl || null,
          sortOrder: categories.length,
          isVisible: true,
        });
        await queryClient.invalidateQueries({ queryKey: queryKeys.adminCategories });
      } else {
        await apiClient.createCollection({
          title: name.trim(),
          description: description.trim() || null,
          imageUrl: imageUrl || null,
          sortOrder: collections.length,
          isVisible: true,
        });
        await queryClient.invalidateQueries({ queryKey: queryKeys.adminCollections });
      }
      setName("");
      setDescription("");
      setImageUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory(id: string, label: string) {
    if (!window.confirm(`Remove department "${label}"?`)) return;
    await apiClient.deleteCategory(id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminCategories });
  }

  async function handleDeleteCollection(id: string, label: string) {
    if (!window.confirm(`Remove collection "${label}"?`)) return;
    await apiClient.deleteCollection(id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminCollections });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <p className="text-xs text-brand-muted mb-1">Merchandising</p>
          <h1 className="text-2xl sm:text-3xl font-medium">Categories &amp; collections</h1>
        </div>

        <div className="inline-flex border border-brand-border bg-brand-canvas self-start">
          <button
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`min-h-[38px] px-4 text-xs transition-colors ${
              activeTab === "categories"
                ? "bg-brand-ink text-brand-onInk font-medium"
                : "text-brand-muted hover:text-brand-ink"
            }`}
          >
            Categories ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("collections")}
            className={`min-h-[38px] px-4 text-xs transition-colors ${
              activeTab === "collections"
                ? "bg-brand-ink text-brand-onInk font-medium"
                : "text-brand-muted hover:text-brand-ink"
            }`}
          >
            Collections ({collections.length})
          </button>
        </div>
      </header>

      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-sm font-medium">
            {activeTab === "categories" ? "Add department" : "Add editorial collection"}
          </h2>
          <div className="space-y-1.5">
            <label className="block text-xs text-brand-muted">
              {activeTab === "categories" ? "Department name *" : "Collection title *"}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                activeTab === "categories"
                  ? "e.g. Women, Men, Accessories"
                  : "e.g. The Harmattan Edit, Adire Atelier"
              }
              className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-brand-muted">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shown on the storefront header..."
              className="w-full border border-brand-border p-3 text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="min-h-[40px] inline-flex items-center gap-2 border border-brand-border px-3.5 py-2 text-xs cursor-pointer hover:border-brand-ink">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Uploading..." : imageUrl ? "Replace 3:4 Cover" : "Upload 3:4 Cover"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={handleImageUpload}
              />
            </label>
            {imageUrl && (
              <div className="w-24 aspect-[3/4] border border-brand-border overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt="Cover preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] bg-brand-ink text-brand-onInk text-xs font-medium inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {saving
              ? "Saving..."
              : activeTab === "categories"
                ? "Create department"
                : "Create collection"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {activeTab === "categories" ? (
            catsLoading ? (
              <div className="h-48 bg-brand-canvas border border-brand-border animate-pulse" />
            ) : categories.length === 0 ? (
              <div className="bg-brand-canvas border border-brand-border p-8 text-center text-xs text-brand-muted">
                No departments yet. Create Women, Men, Accessories, or New Arrivals on the left.
              </div>
            ) : (
              categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-brand-canvas border border-brand-border p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 aspect-[3/4] shrink-0 bg-brand-surface border border-brand-border overflow-hidden">
                      {cat.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{cat.name}</p>
                      <p className="text-xs text-brand-muted font-mono truncate">/{cat.slug}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id, cat.name)}
                    className="min-h-[38px] px-3 text-red-700 hover:bg-red-50 border border-brand-border"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )
          ) : colsLoading ? (
            <div className="h-48 bg-brand-canvas border border-brand-border animate-pulse" />
          ) : collections.length === 0 ? (
            <div className="bg-brand-canvas border border-brand-border p-8 text-center text-xs text-brand-muted">
              No editorial collections yet. Add capsules like &ldquo;The Harmattan Edit&rdquo; or
              &ldquo;Adire Atelier&rdquo;.
            </div>
          ) : (
            collections.map((col) => (
              <div
                key={col.id}
                className="bg-brand-canvas border border-brand-border p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 aspect-[3/4] shrink-0 bg-brand-surface border border-brand-border overflow-hidden">
                    {col.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={col.imageUrl}
                        alt={col.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{col.title}</p>
                    <p className="text-xs text-brand-muted tabular-nums">
                      {col.productCount} pieces · /{col.slug}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCollection(col.id, col.title)}
                  className="min-h-[38px] px-3 text-red-700 hover:bg-red-50 border border-brand-border"
                  aria-label={`Delete ${col.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <AdminShell>
      <CategoriesAndCollectionsContent />
    </AdminShell>
  );
}
