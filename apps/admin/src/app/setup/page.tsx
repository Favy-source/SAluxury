"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Upload, Plus } from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import {
  useAdminCategories,
  useAdminShippingZones,
  useAdminStoreConfig,
} from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

const STEPS = [
  { id: 1, title: "Store details", subtitle: "Name, contact, currency" },
  { id: 2, title: "Brand", subtitle: "Logo and theme" },
  { id: 3, title: "Payments", subtitle: "Paystack, Stripe" },
  { id: 4, title: "Delivery zones", subtitle: "Fees and timings" },
  { id: 5, title: "Catalogue", subtitle: "First products" },
  { id: 6, title: "Launch", subtitle: "Review and go live" },
];

function SetupWizardContent() {
  const router = useRouter();
  const { data: config } = useAdminStoreConfig(apiClient);
  const { data: zonesData, refetch: refetchZones } = useAdminShippingZones(apiClient);
  const { data: catsData, refetch: refetchCats } = useAdminCategories(apiClient);

  const [step, setStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  // Step 1: Store Details
  const [storeName, setStoreName] = useState(brandConfig.name);
  const [legalEntity, setLegalEntity] = useState("");
  const [supportEmail, setSupportEmail] = useState(brandConfig.contact.email);
  const [whatsappNumber, setWhatsappNumber] = useState(brandConfig.contact.whatsappNumber);
  const [city, setCity] = useState(brandConfig.contact.city);
  const [country, setCountry] = useState(brandConfig.contact.country);
  const [usdEnabled, setUsdEnabled] = useState(true);
  const [gbpEnabled, setGbpEnabled] = useState(true);

  // Step 2: Brand
  const [logoUrl, setLogoUrl] = useState("");
  const [themePreset, setThemePreset] = useState("monochrome-luxury");
  const [accentHex, setAccentHex] = useState(brandConfig.theme.palette.accent);
  const [announcementText, setAnnouncementText] = useState(
    "Complimentary Lagos Delivery Over ₦150,000 · Concierge on WhatsApp"
  );
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Step 4: Quick Delivery Zone
  const [zoneName, setZoneName] = useState("Lagos Island Express (Ikoyi, VI, Lekki)");
  const [zoneFeeNaira, setZoneFeeNaira] = useState("5000");
  const [zoneDays, setZoneDays] = useState("Same day if ordered by 2pm");

  // Step 5: Quick Department
  const [catName, setCatName] = useState("Women");

  useEffect(() => {
    if (!config) return;
    setStoreName(config.brandName);
    setSupportEmail(config.supportEmail ?? brandConfig.contact.email);
    setWhatsappNumber(config.whatsappNumber ?? brandConfig.contact.whatsappNumber);
    setUsdEnabled(config.usdEnabled ?? true);
    setGbpEnabled(config.gbpEnabled ?? true);
    setLogoUrl(config.logoUrl ?? "");
    setThemePreset(config.themePreset || "monochrome-luxury");
    setAccentHex(config.accentHex ?? brandConfig.theme.palette.accent);
    setAnnouncementText(config.announcementText ?? "");
  }, [config]);

  function markComplete(stepNum: number) {
    setCompletedSteps((prev) => (prev.includes(stepNum) ? prev : [...prev, stepNum]));
  }

  async function saveStoreConfigAndAdvance(currentStep: number) {
    setSaving(true);
    try {
      await apiClient.updateStoreConfig({
        brandName: storeName.trim(),
        tagline: config?.tagline ?? brandConfig.tagline,
        logoUrl: logoUrl || null,
        announcementText: announcementText.trim() || null,
        whatsappNumber: whatsappNumber.trim() || null,
        supportEmail: supportEmail.trim() || null,
        defaultCurrency: "NGN",
        usdExchangeRate: config?.usdExchangeRate ?? 1600,
        gbpExchangeRate: config?.gbpExchangeRate ?? 2000,
        usdEnabled,
        gbpEnabled,
        freeShippingThresholdMinor:
          config?.freeShippingThresholdMinor ?? brandConfig.commerce.freeShippingThresholdMinor,
        themePreset,
        accentHex,
      });
      markComplete(currentStep);
      setStep((s) => Math.min(6, s + 1));
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await apiClient.uploadMedia(file);
      setLogoUrl(res.url);
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  async function addQuickZone() {
    if (!zoneName.trim()) return;
    setSaving(true);
    try {
      await apiClient.createShippingZone({
        name: zoneName.trim(),
        regionCode: "NG-ZONE",
        feeMinor: Math.round(Number(zoneFeeNaira || 0) * 100),
        estimatedDays: zoneDays.trim() || "1–2 working days",
        isActive: true,
        sortOrder: zonesData?.items.length ?? 0,
      });
      setZoneName("");
      await refetchZones();
    } finally {
      setSaving(false);
    }
  }

  async function addQuickCategory() {
    if (!catName.trim()) return;
    setSaving(true);
    try {
      await apiClient.createCategory({
        name: catName.trim(),
        sortOrder: catsData?.items.length ?? 0,
        isVisible: true,
      });
      setCatName("");
      await refetchCats();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Bar (Matches SA Luxury Mockups (3) Page 5) */}
      <header className="flex items-center justify-between border-b border-brand-border pb-4">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-xl tracking-[0.22em] uppercase">
            {storeName || brandConfig.name}
          </span>
          <span className="text-xs text-brand-muted">Store setup</span>
        </div>
        <Link href="/" className="text-xs underline text-brand-ink">
          Finish later
        </Link>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 6-Step Progress Sidebar (Collapses cleanly on mobile) */}
        <aside className="lg:col-span-4 space-y-3">
          <p className="text-[10px] tracking-editorial uppercase text-brand-muted tabular-nums">
            {completedSteps.length} of 6 complete
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            {STEPS.map((s) => {
              const active = step === s.id;
              const done = completedSteps.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`text-left p-3 flex items-center gap-3 border transition-colors ${
                    active
                      ? "bg-brand-canvas border-brand-ink"
                      : "bg-transparent border-transparent hover:bg-brand-canvas/60"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full border text-[11px] flex items-center justify-center shrink-0 ${
                      done
                        ? "bg-brand-ink text-white border-brand-ink"
                        : active
                          ? "border-brand-ink text-brand-ink font-medium"
                          : "border-brand-border text-brand-muted"
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : s.id}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{s.title}</p>
                    <p className="text-[11px] text-brand-muted truncate hidden sm:block">
                      {s.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Active Step Panel */}
        <div className="lg:col-span-8 space-y-5">
          <section className="bg-brand-canvas border border-brand-border p-6 sm:p-8 space-y-6">
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
              Step {step}
            </p>

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-xl font-medium">Tell us about the store</h1>
                  <p className="text-xs text-brand-muted mt-1">
                    These appear in the footer, emails and receipts across Web and Mobile.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs">Store name</label>
                    <input
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">Registered business name</label>
                    <input
                      value={legalEntity}
                      onChange={(e) => setLegalEntity(e.target.value)}
                      placeholder="e.g. SA Luxury Nigeria Ltd"
                      className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">Customer support email</label>
                    <input
                      type="email"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                      className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">WhatsApp concierge number</label>
                    <input
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">City</label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">Country</label>
                    <input
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <p className="text-xs">Currencies</p>
                  <div className="flex flex-wrap gap-5 text-xs">
                    <label className="inline-flex items-center gap-2 text-brand-muted">
                      <input type="checkbox" checked disabled className="w-4 h-4 accent-brand-ink" />
                      ₦ NGN (default)
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={usdEnabled}
                        onChange={(e) => setUsdEnabled(e.target.checked)}
                        className="w-4 h-4 accent-brand-ink"
                      />
                      $ USD
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gbpEnabled}
                        onChange={(e) => setGbpEnabled(e.target.checked)}
                        className="w-4 h-4 accent-brand-ink"
                      />
                      £ GBP
                    </label>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-xl font-medium">Logo &amp; visual theme</h1>
                  <p className="text-xs text-brand-muted mt-1">
                    Customize the storefront palette and announcement bar live.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs">Brand logo</label>
                    <label className="min-h-[44px] border border-dashed border-brand-border px-4 flex items-center justify-between cursor-pointer hover:border-brand-ink text-xs">
                      <span>{logoUrl ? "Logo uploaded" : uploadingLogo ? "Uploading..." : "Upload logo"}</span>
                      <Upload className="w-4 h-4 text-brand-muted" />
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={handleLogoUpload}
                      />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">Theme preset</label>
                    <select
                      value={themePreset}
                      onChange={(e) => setThemePreset(e.target.value)}
                      className="w-full min-h-[44px] border border-brand-border px-3 text-sm bg-brand-canvas"
                    >
                      <option value="monochrome-luxury">Monochrome Luxury</option>
                      <option value="warm-editorial">Warm Editorial</option>
                      <option value="noir-atelier">Noir Atelier</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs">Announcement bar copy</label>
                  <input
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value)}
                    className="w-full min-h-[42px] border border-brand-border px-3 text-sm"
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-xl font-medium">Payments</h1>
                  <p className="text-xs text-brand-muted mt-1">
                    Paystack powers Nigerian NGN cards, bank transfers, USSD &amp; Apple Pay. Stripe
                    powers international USD/GBP cards.
                  </p>
                </div>
                <div className="border border-brand-border p-4 text-xs space-y-1">
                  <p className="font-medium">Paystack (Primary NGN)</p>
                  <p className="text-brand-muted">
                    Configure <code>PAYSTACK_SECRET_KEY</code> and <code>PAYSTACK_PUBLIC_KEY</code>{" "}
                    in your deployment <code>.env</code>.
                  </p>
                </div>
                <div className="border border-brand-border p-4 text-xs space-y-1">
                  <p className="font-medium">Stripe (International USD / GBP)</p>
                  <p className="text-brand-muted">
                    Configure <code>STRIPE_SECRET_KEY</code> when enabling international card
                    checkout.
                  </p>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-xl font-medium">Delivery zones</h1>
                  <p className="text-xs text-brand-muted mt-1">
                    Add your Lagos, nationwide, international DHL, or boutique pickup options.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={zoneName}
                    onChange={(e) => setZoneName(e.target.value)}
                    placeholder="Zone name"
                    className="min-h-[42px] border border-brand-border px-3 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={zoneFeeNaira}
                    onChange={(e) => setZoneFeeNaira(e.target.value)}
                    placeholder="Fee (₦)"
                    className="min-h-[42px] border border-brand-border px-3 text-xs tabular-nums"
                  />
                  <input
                    value={zoneDays}
                    onChange={(e) => setZoneDays(e.target.value)}
                    placeholder="Estimated window"
                    className="min-h-[42px] border border-brand-border px-3 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={addQuickZone}
                  disabled={saving}
                  className="min-h-[40px] px-4 border border-brand-ink text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add zone
                </button>
                <div className="space-y-1.5 text-xs">
                  {(zonesData?.items ?? []).map((z) => (
                    <div
                      key={z.id}
                      className="flex justify-between py-2 border-b border-brand-border/60"
                    >
                      <span>{z.name}</span>
                      <span className="text-brand-muted">{z.estimatedDays}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-xl font-medium">Catalogue departments</h1>
                  <p className="text-xs text-brand-muted mt-1">
                    Add your main shopping departments (e.g. Women, Men, Accessories).
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Department name"
                    className="flex-1 min-h-[42px] border border-brand-border px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addQuickCategory}
                    disabled={saving}
                    className="min-h-[42px] px-5 bg-brand-ink text-white text-xs"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(catsData?.items ?? []).map((c) => (
                    <span
                      key={c.id}
                      className="px-3 py-1.5 border border-brand-border bg-brand-surface text-xs"
                    >
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="space-y-4">
                <h1 className="text-xl font-medium">Ready to launch {storeName}</h1>
                <p className="text-xs text-brand-muted leading-relaxed">
                  Your storefront, mobile app, and Admin Studio are connected live to Supabase
                  PostgreSQL. Start uploading your pieces and campaign banners right away.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/products/new"
                    className="min-h-[44px] px-6 bg-brand-ink text-white text-xs font-medium inline-flex items-center"
                  >
                    Upload first product
                  </Link>
                  <button
                    type="button"
                    onClick={() => router.push("/")}
                    className="min-h-[44px] px-6 border border-brand-ink text-xs font-medium"
                  >
                    Go to Admin Overview
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Bottom Back / Save & Continue Bar */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="min-h-[42px] px-5 border border-brand-border bg-brand-canvas text-xs text-brand-ink disabled:opacity-40"
            >
              Back
            </button>
            {step < 6 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (step === 1 || step === 2) {
                    void saveStoreConfigAndAdvance(step);
                  } else {
                    markComplete(step);
                    setStep((s) => Math.min(6, s + 1));
                  }
                }}
                className="min-h-[42px] px-6 bg-brand-ink text-brand-onInk text-xs font-medium"
              >
                {saving ? "Saving..." : "Save & continue"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StoreSetupPage() {
  return (
    <AdminShell>
      <SetupWizardContent />
    </AdminShell>
  );
}
