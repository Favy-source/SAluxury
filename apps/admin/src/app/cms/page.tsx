"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Upload, Trash2 } from "lucide-react";
import { queryKeys, useAdminStoreConfig } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function CmsContent() {
  const queryClient = useQueryClient();
  const { data: config, isLoading } = useAdminStoreConfig(apiClient);

  const [brandName, setBrandName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [freeShippingNaira, setFreeShippingNaira] = useState("150000");
  const [themePreset, setThemePreset] = useState("monochrome-luxury");
  const [accentHex, setAccentHex] = useState("#9E2A2B");
  const [usdExchangeRate, setUsdExchangeRate] = useState("1600");
  const [gbpExchangeRate, setGbpExchangeRate] = useState("2000");
  const [usdEnabled, setUsdEnabled] = useState(true);
  const [gbpEnabled, setGbpEnabled] = useState(true);

  // Hero Campaign Editor
  const existingHero = config?.sections.find((s) => s.type === "HERO");
  const [heroEyebrow, setHeroEyebrow] = useState("THE HARMATTAN EDIT · AW26");
  const [heroTitle, setHeroTitle] = useState("Architecture in motion");
  const [heroSubtitle, setHeroSubtitle] = useState(
    "Sculpted tailoring and hand-finished textiles, cut in Lagos for heat, movement and presence."
  );
  const [heroPrimaryLabel, setHeroPrimaryLabel] = useState("Shop women");
  const [heroPrimaryHref, setHeroPrimaryHref] = useState("/shop?category=women");
  const [heroSecondaryLabel, setHeroSecondaryLabel] = useState("Shop men");
  const [heroSecondaryHref, setHeroSecondaryHref] = useState("/shop?category=men");
  const [heroTextTheme, setHeroTextTheme] = useState("light");
  const [heroDesktopUrl, setHeroDesktopUrl] = useState("");
  const [heroMobileUrl, setHeroMobileUrl] = useState("");
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setBrandName(config.brandName);
    setTagline(config.tagline);
    setLogoUrl(config.logoUrl ?? "");
    setAnnouncementText(config.announcementText ?? "");
    setWhatsappNumber(config.whatsappNumber ?? "");
    setSupportEmail(config.supportEmail ?? "");
    setFreeShippingNaira(String(config.freeShippingThresholdMinor / 100));
    setThemePreset(config.themePreset || "monochrome-luxury");
    setAccentHex(config.accentHex ?? "#9E2A2B");
    setUsdExchangeRate(String(config.usdExchangeRate ?? 1600));
    setGbpExchangeRate(String(config.gbpExchangeRate ?? 2000));
    setUsdEnabled(config.usdEnabled ?? true);
    setGbpEnabled(config.gbpEnabled ?? true);

    const h = config.sections.find((s) => s.type === "HERO");
    if (h) {
      setHeroEyebrow(h.eyebrow ?? "");
      setHeroTitle(h.title);
      setHeroSubtitle(h.subtitle ?? "");
      setHeroPrimaryLabel(h.ctaLabel ?? "");
      setHeroPrimaryHref(h.ctaHref ?? "/shop");
      setHeroSecondaryLabel(h.secondaryCtaLabel ?? "");
      setHeroSecondaryHref(h.secondaryCtaHref ?? "/shop");
      setHeroTextTheme(h.textTheme ?? "light");
      setHeroDesktopUrl(h.desktopImageUrl ?? "");
      setHeroMobileUrl(h.mobileImageUrl ?? "");
    }
  }, [config]);

  async function uploadTo(slot: "desktop" | "mobile" | "logo", e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const res = await apiClient.uploadMedia(file);
      if (slot === "desktop") setHeroDesktopUrl(res.url);
      if (slot === "mobile") setHeroMobileUrl(res.url);
      if (slot === "logo") setLogoUrl(res.url);
    } finally {
      setUploadingSlot(null);
      e.target.value = "";
    }
  }

  async function handlePublishAll(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiClient.updateStoreConfig({
        brandName: brandName.trim(),
        tagline: tagline.trim(),
        logoUrl: logoUrl || null,
        announcementText: announcementText.trim() || null,
        whatsappNumber: whatsappNumber.trim() || null,
        supportEmail: supportEmail.trim() || null,
        defaultCurrency: "NGN",
        usdExchangeRate: Number(usdExchangeRate) || 1600,
        gbpExchangeRate: Number(gbpExchangeRate) || 2000,
        usdEnabled,
        gbpEnabled,
        freeShippingThresholdMinor: Math.round(Number(freeShippingNaira || 0) * 100),
        themePreset,
        accentHex,
      });

      const heroPayload = {
        type: "HERO" as const,
        eyebrow: heroEyebrow.trim() || null,
        title: heroTitle.trim(),
        subtitle: heroSubtitle.trim() || null,
        ctaLabel: heroPrimaryLabel.trim() || null,
        ctaHref: heroPrimaryHref.trim() || "/shop",
        secondaryCtaLabel: heroSecondaryLabel.trim() || null,
        secondaryCtaHref: heroSecondaryHref.trim() || null,
        textTheme: heroTextTheme,
        desktopImageUrl: heroDesktopUrl || null,
        mobileImageUrl: heroMobileUrl || null,
        sortOrder: 0,
        isActive: true,
      };

      if (existingHero) {
        await apiClient.updateStorefrontSection(existingHero.id, heroPayload);
      } else {
        await apiClient.createStorefrontSection(heroPayload);
      }

      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStoreConfig });
      setMessage("Changes published live to both Web storefront and Mobile app.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handlePublishAll} className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-medium">Storefront</h1>
          <p className="text-xs text-brand-muted mt-0.5">
            Homepage sections and brand settings. Publishing updates web and mobile together.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] px-4 border border-brand-border bg-brand-canvas text-xs inline-flex items-center hover:border-brand-ink"
          >
            Preview homepage
          </a>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-5 bg-brand-ink text-brand-onInk text-xs font-medium hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Publish changes"}
          </button>
        </div>
      </header>

      {message && (
        <div className="border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
          {message}
        </div>
      )}

      {isLoading ? (
        <div className="h-96 bg-brand-canvas border border-brand-border animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 4 Cols: Homepage Sections List (matches Mockup Page 3) */}
          <section className="xl:col-span-4 bg-brand-canvas border border-brand-border p-5 space-y-4">
            <h2 className="text-sm font-medium">Homepage sections</h2>
            <div className="divide-y divide-brand-border/70 text-xs">
              {[
                { name: "Announcement bar", sub: "Top banner message" },
                { name: "Hero campaign banner", sub: "Desktop 16:9 + Mobile 4:5 artwork", active: true },
                { name: "Category tiles", sub: "Live departments grid" },
                { name: "New arrivals", sub: "Featured product rail" },
                { name: "Editorial split", sub: "Atelier story & lookbook" },
                { name: "Collections", sub: "Curated capsules" },
                { name: "WhatsApp concierge", sub: "Private styling band" },
              ].map((sec) => (
                <div
                  key={sec.name}
                  className={`py-3 px-2 flex items-center justify-between gap-2 ${
                    sec.active ? "bg-brand-surface font-medium" : ""
                  }`}
                >
                  <div>
                    <p>{sec.name}</p>
                    <p className="text-[11px] text-brand-muted font-normal">{sec.sub}</p>
                  </div>
                  <span className="w-8 h-4 rounded-full bg-brand-ink relative inline-block shrink-0">
                    <span className="w-3 h-3 rounded-full bg-white absolute right-0.5 top-0.5" />
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Right 8 Cols: Hero Campaign + Brand & Contact + Currencies */}
          <div className="xl:col-span-8 space-y-6">
            {/* Hero Campaign Banner Card */}
            <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium">Hero campaign banner</h2>
                <span className="px-2 py-0.5 text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Live
                </span>
              </div>

              {/* Side-by-side Desktop 16:9 & Mobile 4:5 Artworks */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8 space-y-1.5">
                  <p className="text-[11px] text-brand-muted">Desktop artwork · 16:9</p>
                  <div className="relative aspect-[16/9] bg-[#24211E] overflow-hidden p-5 flex flex-col justify-end">
                    {heroDesktopUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={heroDesktopUrl}
                        alt="Desktop hero"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/35" />
                    <label className="absolute top-3 right-3 z-10 bg-white text-brand-ink px-3 py-1.5 text-[11px] font-medium cursor-pointer hover:opacity-90">
                      {uploadingSlot === "desktop" ? "Uploading..." : "Replace"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => uploadTo("desktop", e)}
                      />
                    </label>
                    <div className="relative z-10 text-white space-y-1">
                      <p className="text-[10px] tracking-editorial uppercase opacity-80">
                        {heroEyebrow}
                      </p>
                      <p className="font-display text-2xl">{heroTitle}</p>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-4 space-y-1.5">
                  <p className="text-[11px] text-brand-muted">Mobile · 4:5</p>
                  <div className="relative aspect-[4/5] bg-[#24211E] overflow-hidden">
                    {heroMobileUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={heroMobileUrl}
                        alt="Mobile hero"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <label className="absolute top-3 right-3 z-10 bg-white text-brand-ink px-3 py-1.5 text-[11px] font-medium cursor-pointer hover:opacity-90">
                      {uploadingSlot === "mobile" ? "Uploading..." : "Replace"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => uploadTo("mobile", e)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-brand-muted">Eyebrow</label>
                  <input
                    value={heroEyebrow}
                    onChange={(e) => setHeroEyebrow(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-brand-muted">Headline *</label>
                  <input
                    required
                    value={heroTitle}
                    onChange={(e) => setHeroTitle(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-brand-muted">Primary button</label>
                  <input
                    value={heroPrimaryLabel}
                    onChange={(e) => setHeroPrimaryLabel(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-brand-muted">Hero subtitle</label>
                <input
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-brand-muted">Primary link</label>
                  <input
                    value={heroPrimaryHref}
                    onChange={(e) => setHeroPrimaryHref(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-brand-muted">Secondary button</label>
                  <input
                    value={heroSecondaryLabel}
                    onChange={(e) => setHeroSecondaryLabel(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-brand-muted">Secondary link</label>
                  <input
                    value={heroSecondaryHref}
                    onChange={(e) => setHeroSecondaryHref(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
              </div>
            </section>

            {/* Brand & Contact */}
            <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-sm font-medium">Brand & contact</h2>
                <p className="text-xs text-brand-muted">
                  Overrides on top of the white-label brand kit set at deploy time.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs text-brand-muted">Logo</label>
                  <div className="border border-dashed border-brand-border p-3 flex items-center justify-between gap-2 min-h-[54px]">
                    {logoUrl ? (
                      <div className="flex items-center gap-2 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={logoUrl} alt="Logo" className="h-7 object-contain" />
                        <button
                          type="button"
                          onClick={() => setLogoUrl("")}
                          className="text-brand-muted hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="font-display text-xs tracking-[0.2em] uppercase">
                        {brandName}
                      </span>
                    )}
                    <label className="px-2.5 py-1 border border-brand-border text-[11px] cursor-pointer hover:border-brand-ink inline-flex items-center gap-1">
                      <Upload className="w-3 h-3" />
                      {uploadingSlot === "logo" ? "..." : "Upload"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => uploadTo("logo", e)}
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-brand-muted">Accent colour</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentHex}
                      onChange={(e) => setAccentHex(e.target.value)}
                      className="w-11 h-11 border border-brand-border shrink-0"
                    />
                    <input
                      value={accentHex}
                      onChange={(e) => setAccentHex(e.target.value)}
                      className="w-full min-h-[42px] border border-brand-border px-2.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-brand-muted">WhatsApp concierge number</label>
                  <input
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className="w-full min-h-[42px] border border-brand-border px-3 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs text-brand-muted">Brand display name</label>
                  <input
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-brand-muted">Theme preset</label>
                  <select
                    value={themePreset}
                    onChange={(e) => setThemePreset(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs bg-brand-canvas"
                  >
                    <option value="monochrome-luxury">Monochrome Luxury</option>
                    <option value="warm-editorial">Warm Editorial</option>
                    <option value="noir-atelier">Noir Atelier</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-brand-muted">Free shipping threshold (₦)</label>
                  <input
                    type="number"
                    min={0}
                    value={freeShippingNaira}
                    onChange={(e) => setFreeShippingNaira(e.target.value)}
                    className="w-full min-h-[40px] border border-brand-border px-3 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-brand-muted">Announcement bar message</label>
                <input
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  className="w-full min-h-[40px] border border-brand-border px-3 text-xs"
                />
              </div>
            </section>

            {/* Currencies Table (matches Mockup Page 3) */}
            <section className="bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4">
              <h2 className="text-sm font-medium">Currencies</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-brand-border text-brand-muted">
                    <tr>
                      <th className="py-2 font-normal">Currency</th>
                      <th className="py-2 font-normal">Rate (₦ per 1 unit)</th>
                      <th className="py-2 font-normal">Checkout via</th>
                      <th className="py-2 font-normal text-right">Enabled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    <tr>
                      <td className="py-3 font-medium">₦ NGN · default</td>
                      <td className="py-3 text-brand-muted">—</td>
                      <td className="py-3">Paystack</td>
                      <td className="py-3 text-right text-brand-muted">Always</td>
                    </tr>
                    <tr>
                      <td className="py-3 font-medium">$ USD</td>
                      <td className="py-3">
                        <input
                          type="number"
                          min={1}
                          value={usdExchangeRate}
                          onChange={(e) => setUsdExchangeRate(e.target.value)}
                          className="w-28 min-h-[34px] border border-brand-border px-2.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-3">Stripe</td>
                      <td className="py-3 text-right">
                        <input
                          type="checkbox"
                          checked={usdEnabled}
                          onChange={(e) => setUsdEnabled(e.target.checked)}
                          className="w-4 h-4 accent-brand-ink"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 font-medium">£ GBP</td>
                      <td className="py-3">
                        <input
                          type="number"
                          min={1}
                          value={gbpExchangeRate}
                          onChange={(e) => setGbpExchangeRate(e.target.value)}
                          className="w-28 min-h-[34px] border border-brand-border px-2.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-3">Stripe</td>
                      <td className="py-3 text-right">
                        <input
                          type="checkbox"
                          checked={gbpEnabled}
                          onChange={(e) => setGbpEnabled(e.target.checked)}
                          className="w-4 h-4 accent-brand-ink"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </form>
  );
}

export default function CmsPage() {
  return (
    <AdminShell>
      <CmsContent />
    </AdminShell>
  );
}
