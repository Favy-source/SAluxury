"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Upload } from "lucide-react";
import { queryKeys, useAdminStoreConfig } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function CmsContent() {
  const queryClient = useQueryClient();
  const { data: config, isLoading } = useAdminStoreConfig(apiClient);

  const [brandName, setBrandName] = useState("");
  const [tagline, setTagline] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [freeShippingNaira, setFreeShippingNaira] = useState("150000");
  const [accentHex, setAccentHex] = useState("#9E2A2B");

  // New Hero / Editorial Section state
  const [secEyebrow, setSecEyebrow] = useState("NEW SEASON EDITORIAL");
  const [secTitle, setSecTitle] = useState("");
  const [secSubtitle, setSecSubtitle] = useState("");
  const [secCtaLabel, setSecCtaLabel] = useState("Explore Collection");
  const [secCtaHref, setSecCtaHref] = useState("/shop");
  const [secDesktopUrl, setSecDesktopUrl] = useState("");
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setBrandName(config.brandName);
    setTagline(config.tagline);
    setAnnouncementText(config.announcementText ?? "");
    setWhatsappNumber(config.whatsappNumber ?? "");
    setSupportEmail(config.supportEmail ?? "");
    setFreeShippingNaira(String(config.freeShippingThresholdMinor / 100));
    setAccentHex(config.accentHex ?? "#9E2A2B");
  }, [config]);

  async function handleSaveBranding(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiClient.updateStoreConfig({
        brandName: brandName.trim(),
        tagline: tagline.trim(),
        announcementText: announcementText.trim() || null,
        whatsappNumber: whatsappNumber.trim() || null,
        supportEmail: supportEmail.trim() || null,
        defaultCurrency: "NGN",
        freeShippingThresholdMinor: Math.round(Number(freeShippingNaira || 0) * 100),
        accentHex,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStoreConfig });
      setMessage("Storefront branding updated live across Web & Mobile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBannerUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const res = await apiClient.uploadMedia(file);
      setSecDesktopUrl(res.url);
    } finally {
      setUploadingBanner(false);
      e.target.value = "";
    }
  }

  async function handleAddSection(e: FormEvent) {
    e.preventDefault();
    await apiClient.createStorefrontSection({
      type: "HERO",
      eyebrow: secEyebrow.trim() || null,
      title: secTitle.trim(),
      subtitle: secSubtitle.trim() || null,
      ctaLabel: secCtaLabel.trim() || null,
      ctaHref: secCtaHref.trim() || "/shop",
      desktopImageUrl: secDesktopUrl || null,
      mobileImageUrl: secDesktopUrl || null,
      sortOrder: config?.sections.length ?? 0,
      isActive: true,
    });
    setSecTitle("");
    setSecSubtitle("");
    setSecDesktopUrl("");
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminStoreConfig });
  }

  async function handleDeleteSection(id: string) {
    await apiClient.deleteStorefrontSection(id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminStoreConfig });
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-brand-border pb-6">
        <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1">
          Visual CMS
        </p>
        <h1 className="font-display text-3xl sm:text-4xl">Storefront Design & Branding</h1>
      </header>

      {message && (
        <div className="border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
          {message}
        </div>
      )}

      {isLoading ? (
        <div className="h-72 bg-brand-canvas border border-brand-border animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Global Store Settings */}
          <form
            onSubmit={handleSaveBranding}
            className="xl:col-span-6 bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
              Live Brand Identity (White-Label Controls)
            </h2>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Brand Display Name</label>
              <input
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Editorial Tagline</label>
              <input
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Top Announcement Bar Copy</label>
              <input
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">WhatsApp Concierge</label>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+2348000000000"
                  className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Support Email</label>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">
                  Free Shipping Threshold (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={freeShippingNaira}
                  onChange={(e) => setFreeShippingNaira(e.target.value)}
                  className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Signature Accent Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={accentHex}
                    onChange={(e) => setAccentHex(e.target.value)}
                    className="w-11 h-11 border border-brand-border"
                  />
                  <span className="text-xs font-mono text-brand-muted">{accentHex}</span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[46px] bg-brand-ink text-brand-onInk text-xs uppercase tracking-caps font-medium"
            >
              {saving ? "Saving..." : "Save Storefront Settings"}
            </button>
          </form>

          {/* Homepage Campaign Banners */}
          <div className="xl:col-span-6 space-y-5">
            <form
              onSubmit={handleAddSection}
              className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4"
            >
              <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
                Add Homepage Hero / Campaign Banner
              </h2>
              <input
                value={secEyebrow}
                onChange={(e) => setSecEyebrow(e.target.value)}
                placeholder="Eyebrow (e.g. AUTUMN CAMPAIGN)"
                className="w-full min-h-[42px] border border-brand-border px-3.5 text-sm"
              />
              <input
                required
                value={secTitle}
                onChange={(e) => setSecTitle(e.target.value)}
                placeholder="Campaign Headline *"
                className="w-full min-h-[42px] border border-brand-border px-3.5 text-sm"
              />
              <textarea
                rows={2}
                value={secSubtitle}
                onChange={(e) => setSecSubtitle(e.target.value)}
                placeholder="Subtitle copy..."
                className="w-full border border-brand-border p-3 text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={secCtaLabel}
                  onChange={(e) => setSecCtaLabel(e.target.value)}
                  placeholder="Button Label"
                  className="min-h-[42px] border border-brand-border px-3 text-sm"
                />
                <input
                  value={secCtaHref}
                  onChange={(e) => setSecCtaHref(e.target.value)}
                  placeholder="Link (e.g. /shop?category=women)"
                  className="min-h-[42px] border border-brand-border px-3 text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="min-h-[42px] inline-flex items-center gap-2 border border-brand-border px-3.5 py-2 text-xs uppercase tracking-caps cursor-pointer hover:border-brand-ink">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingBanner ? "Uploading..." : "Upload Campaign Artwork"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={handleBannerUpload}
                  />
                </label>
                {secDesktopUrl && (
                  <div className="aspect-[16/9] w-full max-w-sm border border-brand-border overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={secDesktopUrl}
                      alt="Hero preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] border border-brand-ink text-xs uppercase tracking-caps font-medium hover:bg-brand-ink hover:text-brand-onInk transition-colors inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Add Campaign Banner
              </button>
            </form>

            <div className="space-y-3">
              {(config?.sections ?? []).map((sec) => (
                <div
                  key={sec.id}
                  className="bg-brand-canvas border border-brand-border p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-editorial text-brand-muted">
                      {sec.type}
                    </p>
                    <p className="text-sm font-medium truncate">{sec.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSection(sec.id)}
                    className="min-h-[40px] px-3 text-red-700 hover:bg-red-50 border border-brand-border"
                    aria-label="Remove section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CmsPage() {
  return (
    <AdminShell>
      <CmsContent />
    </AdminShell>
  );
}
