"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Upload } from "lucide-react";
import { queryKeys, useAdminCategories } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function CategoriesContent() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminCategories(apiClient);
  const categories = data?.items ?? [];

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
      await apiClient.createCategory({
        name: name.trim(),
        description: description.trim() || null,
        imageUrl: imageUrl || null,
        sortOrder: categories.length,
        isVisible: true,
      });
      setName("");
      setDescription("");
      setImageUrl("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminCategories });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, label: string) {
    if (!window.confirm(`Remove department "${label}"?`)) return;
    await apiClient.deleteCategory(id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminCategories });
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-brand-border pb-6">
        <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1">Navigation</p>
        <h1 className="font-display text-3xl sm:text-4xl">Departments & Categories</h1>
      </header>

      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
            Add Department
          </h2>
          <div className="space-y-1.5">
            <label className="block text-xs text-brand-muted">Department Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Women, Men, Accessories"
              className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-brand-muted">Short Editorial Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shown on category header banners..."
              className="w-full border border-brand-border p-3 text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="min-h-[42px] inline-flex items-center gap-2 border border-brand-border px-3.5 py-2 text-xs uppercase tracking-caps cursor-pointer hover:border-brand-ink">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Uploading..." : imageUrl ? "Replace Cover Photo" : "Upload Cover Photo"}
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
            className="w-full min-h-[46px] bg-brand-ink text-brand-onInk text-xs uppercase tracking-caps font-medium inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> {saving ? "Saving..." : "Create Department"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {isLoading ? (
            <div className="h-48 bg-brand-canvas border border-brand-border animate-pulse" />
          ) : categories.length === 0 ? (
            <div className="bg-brand-canvas border border-brand-border p-8 text-center text-xs text-brand-muted">
              No departments yet. Create your first department (e.g., Women, Men, Accessories) using
              the form on the left.
            </div>
          ) : (
            categories.map((cat) => (
              <div
                key={cat.id}
                className="bg-brand-canvas border border-brand-border p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 aspect-[3/4] shrink-0 bg-brand-surface border border-brand-border overflow-hidden">
                    {cat.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{cat.name}</p>
                    <p className="text-xs text-brand-muted font-mono truncate">/{cat.slug}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(cat.id, cat.name)}
                  className="min-h-[40px] px-3 text-red-700 hover:bg-red-50 border border-brand-border"
                  aria-label={`Delete ${cat.name}`}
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
      <CategoriesContent />
    </AdminShell>
  );
}
