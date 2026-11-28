"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import { useShippingZones, useStorefrontConfig } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { useStorefront } from "@/lib/store";

const NIGERIAN_STATES = [
  "Lagos",
  "Abuja (FCT)",
  "Rivers",
  "Ogun",
  "Oyo",
  "Kano",
  "Enugu",
  "Delta",
  "Kaduna",
  "Anambra",
  "International / Outside Nigeria",
];

export default function WebCheckoutPage() {
  const { bag, bagCount, bagSubtotalMinorNgn, currency, formatPrice } = useStorefront();
  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: zonesData, isLoading: zonesLoading } = useShippingZones(apiClient);
  const zones = zonesData?.items ?? [];

  // 1. Contact
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("+234 ");
  const [whatsappUpdates, setWhatsappUpdates] = useState(true);

  // 2. Address
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Lagos");
  const [landmark, setLandmark] = useState("");

  // 3. Delivery Zone
  const [selectedZoneId, setSelectedZoneId] = useState("");

  // 4. Payment & Promo
  const [provider, setProvider] = useState<"paystack" | "stripe">("paystack");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountMinor: number;
    message: string;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedZoneId && zones.length > 0) {
      setSelectedZoneId(zones[0].id);
    }
  }, [zones, selectedZoneId]);

  const freeThreshold =
    storeConfig?.freeShippingThresholdMinor ?? brandConfig.commerce.freeShippingThresholdMinor;
  const activeZone = zones.find((z) => z.id === selectedZoneId);
  const isIntlZone = activeZone?.regionCode.toUpperCase().includes("INTL") ?? false;
  const shippingFeeMinor = !activeZone
    ? 0
    : !isIntlZone && bagSubtotalMinorNgn >= freeThreshold
      ? 0
      : activeZone.feeMinor;

  const discountMinor = appliedPromo?.discountMinor ?? 0;
  const totalMinor = Math.max(0, bagSubtotalMinorNgn - discountMinor + shippingFeeMinor);

  async function handleApplyPromo() {
    if (!promoInput.trim()) return;
    setPromoError(null);
    try {
      const res = await apiClient.validatePromo({
        code: promoInput.trim(),
        subtotalMinor: bagSubtotalMinorNgn,
      });
      if (!res.valid) {
        setAppliedPromo(null);
        setPromoError(res.message);
      } else {
        setAppliedPromo({
          code: res.code,
          discountMinor: res.discountMinor,
          message: res.message,
        });
      }
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : "Could not validate promo code.");
    }
  }

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (bag.length === 0) return;
    if (!selectedZoneId) {
      setError("Please select a delivery zone (configure delivery zones in Admin Studio first).");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const res = await apiClient.initializeCheckout({
        customerEmail: email.trim(),
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim(),
        customerPhone: whatsapp.trim(),
        whatsappUpdates,
        shippingAddress: {
          street: street.trim(),
          city: city.trim(),
          state,
          country: state.startsWith("International") ? "International" : "Nigeria",
          landmark: landmark.trim() || undefined,
        },
        shippingZoneId: selectedZoneId,
        promoCode: appliedPromo?.code,
        paymentProvider: provider,
        currency: provider === "stripe" ? (currency === "GBP" ? "GBP" : "USD") : "NGN",
        callbackUrl: `${origin}/order/verify`,
        items: bag.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      });

      window.location.href = res.authorizationUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-brand-canvas text-brand-ink overflow-x-clip">
      {/* Minimal Checkout Header (Matches SA Luxury Mockups Page 7, fixed h-16 = 0 CLS) */}
      <header className="h-16 border-b border-brand-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between">
          <Link
            href="/"
            className="font-display text-xl sm:text-2xl tracking-[0.26em] uppercase font-medium"
          >
            {storeConfig?.brandName ?? brandConfig.name}
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs text-brand-muted">
            <Lock className="w-3.5 h-3.5" /> Secure checkout
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <h1 className="font-display text-4xl sm:text-5xl font-normal mb-8">Checkout</h1>

        {bag.length === 0 ? (
          <div className="border border-brand-border bg-brand-surface/50 p-12 text-center space-y-4">
            <p className="font-display text-2xl">Your bag is currently empty</p>
            <Link
              href="/shop"
              className="inline-flex items-center justify-center min-h-[44px] px-7 bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase"
            >
              Return to Shop
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleCheckout}
            className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
          >
            {/* Left 7 Columns: Numbered Checkout Sections (Matches Mockup Page 7) */}
            <div className="lg:col-span-7 space-y-10">
              {error && (
                <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
                  {error}
                </div>
              )}

              {/* 1 · CONTACT */}
              <section className="space-y-4">
                <h2 className="text-[11px] tracking-editorial uppercase text-brand-muted">
                  1 · Contact
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs">Email</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">WhatsApp number</label>
                    <input
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="+234 801 234 5678"
                      className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whatsappUpdates}
                    onChange={(e) => setWhatsappUpdates(e.target.checked)}
                    className="w-4 h-4 accent-brand-ink"
                  />
                  <span>Send order updates on WhatsApp</span>
                </label>
              </section>

              {/* 2 · DELIVERY ADDRESS */}
              <section className="space-y-4">
                <h2 className="text-[11px] tracking-editorial uppercase text-brand-muted">
                  2 · Delivery Address
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs">First name</label>
                    <input
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">Last name</label>
                    <input
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs">Street address</label>
                  <input
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="House number and street"
                    className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs">Area / city</label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Ikoyi, Lekki Phase 1"
                      className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs">State</label>
                    <select
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full min-h-[44px] border border-brand-border px-3 text-sm bg-brand-canvas"
                    >
                      {NIGERIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs">Landmark &amp; gate notes</label>
                  <textarea
                    rows={2}
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Nearest landmark, estate gate, security instructions"
                    className="w-full border border-brand-border p-3 text-sm focus:outline-none focus:border-brand-ink"
                  />
                </div>
              </section>

              {/* 3 · DELIVERY ZONE (Live from Supabase) */}
              <section className="space-y-3">
                <h2 className="text-[11px] tracking-editorial uppercase text-brand-muted">
                  3 · Delivery Zone
                </h2>
                {zonesLoading ? (
                  <div className="h-44 bg-brand-surface animate-pulse" />
                ) : zones.length === 0 ? (
                  <div className="border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                    No delivery zones configured yet. Add your Lagos &amp; nationwide delivery zones
                    in the Admin Studio.
                  </div>
                ) : (
                  <div className="border border-brand-border divide-y divide-brand-border">
                    {zones.map((z) => {
                      const active = selectedZoneId === z.id;
                      const intl = z.regionCode.toUpperCase().includes("INTL");
                      const effectiveFee =
                        !intl && bagSubtotalMinorNgn >= freeThreshold ? 0 : z.feeMinor;

                      return (
                        <label
                          key={z.id}
                          className={`p-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                            active ? "bg-brand-surface" : "bg-brand-canvas hover:bg-brand-surface/50"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="radio"
                              name="delivery-zone"
                              checked={active}
                              onChange={() => setSelectedZoneId(z.id)}
                              className="mt-1 accent-brand-ink"
                            />
                            <div>
                              <p className="text-xs font-medium">{z.name}</p>
                              <p className="text-[11px] text-brand-muted mt-0.5">
                                {z.estimatedDays}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-medium tabular-nums shrink-0">
                            {effectiveFee === 0 ? "Complimentary" : formatPrice(effectiveFee)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 4 · PAYMENT */}
              <section className="space-y-4">
                <h2 className="text-[11px] tracking-editorial uppercase text-brand-muted">
                  4 · Payment
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setProvider("paystack")}
                    className={`p-4 text-left border transition-colors ${
                      provider === "paystack"
                        ? "border-brand-ink bg-brand-canvas"
                        : "border-brand-border hover:border-brand-muted"
                    }`}
                  >
                    <p className="text-xs font-medium">Paystack</p>
                    <p className="text-[11px] text-brand-muted mt-1">
                      Card, bank transfer, USSD, Apple Pay
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProvider("stripe")}
                    className={`p-4 text-left border transition-colors ${
                      provider === "stripe"
                        ? "border-brand-ink bg-brand-canvas"
                        : "border-brand-border hover:border-brand-muted"
                    }`}
                  >
                    <p className="text-xs font-medium">Stripe</p>
                    <p className="text-[11px] text-brand-muted mt-1">
                      International cards in USD / GBP
                    </p>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || zones.length === 0}
                  className="w-full min-h-[52px] bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase font-medium hover:opacity-90 disabled:opacity-50 tabular-nums"
                >
                  {submitting
                    ? "Connecting to secure payment..."
                    : `Pay ${formatPrice(totalMinor)} Securely`}
                </button>
                <p className="text-[11px] text-brand-muted text-center">
                  You&apos;ll complete payment in the{" "}
                  {provider === "paystack" ? "Paystack" : "Stripe"} window. Card details never touch
                  our servers.
                </p>
              </section>
            </div>

            {/* Right 5 Columns: Sticky Bag Summary & Promo Code (Matches Mockup Page 7) */}
            <aside className="lg:col-span-5 lg:sticky lg:top-8 bg-brand-surface border border-brand-border p-6 space-y-6">
              <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
                Your Bag ({bagCount})
              </p>

              <div className="space-y-4">
                {bag.map((item) => (
                  <div key={item.variantId} className="flex gap-3.5">
                    <div
                      className="w-16 aspect-[3/4] shrink-0 border border-brand-border overflow-hidden"
                      style={{ backgroundColor: item.colorwayHex }}
                    >
                      {item.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.productTitle}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{item.productTitle}</p>
                        <p className="text-[11px] text-brand-muted mt-0.5">
                          {item.colorwayName} · {item.size} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="font-medium tabular-nums shrink-0">
                        {formatPrice(item.unitPriceMinorNgn * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Promo Code Input */}
              <div className="space-y-1.5 pt-2 border-t border-brand-border">
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code"
                    className="flex-1 min-h-[42px] border border-brand-border bg-brand-canvas px-3 text-xs uppercase font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="min-h-[42px] px-4 border border-brand-ink bg-brand-canvas text-[11px] tracking-caps uppercase font-medium hover:bg-brand-ink hover:text-brand-onInk transition-colors"
                  >
                    Apply
                  </button>
                </div>
                {appliedPromo && (
                  <p className="text-[11px] text-emerald-800">{appliedPromo.message}</p>
                )}
                {promoError && <p className="text-[11px] text-brand-accent">{promoError}</p>}
              </div>

              {/* Totals */}
              <div className="space-y-2.5 pt-3 border-t border-brand-border text-xs">
                <div className="flex justify-between">
                  <span className="text-brand-muted">Subtotal</span>
                  <span className="tabular-nums">{formatPrice(bagSubtotalMinorNgn)}</span>
                </div>
                {discountMinor > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discount ({appliedPromo?.code})</span>
                    <span className="tabular-nums">−{formatPrice(discountMinor)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-brand-muted">
                    Delivery{activeZone ? ` · ${activeZone.name}` : ""}
                  </span>
                  <span className="tabular-nums">
                    {shippingFeeMinor === 0 ? "Complimentary" : formatPrice(shippingFeeMinor)}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-brand-border text-sm font-medium">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(totalMinor)}</span>
                </div>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
