"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  User,
  Heart,
  Menu,
  X,
  ArrowRight,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { brandConfig, type CurrencyCode } from "@saluxury/brand-config";
import { useCategories, useProducts, useStorefrontConfig } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { useStorefront } from "@/lib/store";

export function StorefrontChrome({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterJoined, setNewsletterJoined] = useState(false);

  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: categoriesData } = useCategories(apiClient);
  const {
    bag,
    bagCount,
    bagSubtotalMinorNgn,
    bagOpen,
    setBagOpen,
    searchOpen,
    setSearchOpen,
    updateQty,
    removeFromBag,
    currency,
    setCurrency,
    formatPrice,
    wishlistIds,
  } = useStorefront();

  const { data: searchResults } = useProducts(
    apiClient,
    searchOpen && searchQuery.trim().length > 1 ? { search: searchQuery.trim(), limit: 6 } : undefined
  );

  const brandName = storeConfig?.brandName ?? brandConfig.name;
  const announcement =
    storeConfig?.announcementText ??
    "COMPLIMENTARY LAGOS DELIVERY OVER ₦150,000 · CONCIERGE ON WHATSAPP";
  const freeThreshold =
    storeConfig?.freeShippingThresholdMinor ?? brandConfig.commerce.freeShippingThresholdMinor;

  const navItems = categoriesData?.items?.length
    ? categoriesData.items
    : brandConfig.defaultNavigation.map((n, i) => ({ id: n.slug, slug: n.slug, name: n.label, sortOrder: i }));

  const remainingForFree = Math.max(0, freeThreshold - bagSubtotalMinorNgn);
  const progressPct = Math.min(100, Math.round((bagSubtotalMinorNgn / Math.max(1, freeThreshold)) * 100));

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-brand-canvas text-brand-ink">
      {/* Fixed-height Announcement Bar (0 CLS) */}
      <div className="h-9 bg-brand-ink text-brand-onInk px-4 flex items-center justify-center">
        <p className="text-[10px] sm:text-[11px] tracking-caps uppercase truncate max-w-full">
          {announcement}
        </p>
      </div>

      {/* Centered-Wordmark Editorial Navbar (Matches SA Luxury Mockups Page 1, fixed h-16) */}
      <header className="sticky top-0 z-30 h-16 bg-brand-canvas/95 backdrop-blur border-b border-brand-border">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-full grid grid-cols-3 lg:grid-cols-12 items-center gap-2">
          {/* Left: Mobile Hamburger OR Desktop Categories */}
          <div className="lg:col-span-5 flex items-center gap-6">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden -ml-2 p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
            >
              <Menu className="w-5 h-5" strokeWidth={1.6} />
            </button>

            <nav className="hidden lg:flex items-center gap-6 text-[11px] tracking-caps uppercase font-medium">
              {navItems.slice(0, 5).map((cat) => (
                <Link
                  key={cat.id}
                  href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="text-brand-ink/80 hover:text-brand-ink transition-colors whitespace-nowrap"
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          </div>

          {/* Center: Signature Spaced Serif Wordmark */}
          <div className="lg:col-span-2 flex justify-center">
            <Link
              href="/"
              className="font-display text-lg sm:text-xl lg:text-2xl tracking-[0.28em] uppercase font-medium whitespace-nowrap"
            >
              {brandName}
            </Link>
          </div>

          {/* Right: Utility Icons */}
          <div className="lg:col-span-5 flex items-center justify-end gap-1 sm:gap-2">
            <button
              type="button"
              aria-label="Search catalog"
              onClick={() => setSearchOpen(true)}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-brand-ink/80 hover:text-brand-ink"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>
            <Link
              href="/account"
              aria-label="Account"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] items-center justify-center text-brand-ink/80 hover:text-brand-ink"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </Link>
            <Link
              href="/shop?saved=true"
              aria-label="Wishlist"
              className="hidden sm:inline-flex relative min-w-[40px] min-h-[40px] items-center justify-center text-brand-ink/80 hover:text-brand-ink"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1 w-3.5 h-3.5 rounded-full bg-brand-ink text-white text-[9px] flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label="Open shopping bag"
              onClick={() => setBagOpen(true)}
              className="relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-brand-ink"
            >
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {bagCount > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-brand-ink text-white text-[10px] font-medium flex items-center justify-center tabular-nums">
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* 4-Column Luxury Footer (Matches SA Luxury Mockups Page 3) */}
      <footer className="border-t border-brand-border bg-brand-canvas mt-16">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 text-xs">
          {/* Newsletter */}
          <div className="lg:col-span-4 space-y-4">
            <p className="font-display text-lg tracking-[0.24em] uppercase">{brandName}</p>
            <p className="text-brand-muted leading-relaxed max-w-xs">
              New arrivals and private appointments, first. No more than two emails a month.
            </p>
            {newsletterJoined ? (
              <p className="text-brand-ink font-medium">Thank you — you are on the list.</p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newsletterEmail.trim()) setNewsletterJoined(true);
                }}
                className="flex border-b border-brand-ink max-w-xs"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Email address"
                  className="flex-1 py-2.5 bg-transparent text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 text-[11px] uppercase tracking-caps font-medium"
                >
                  JOIN
                </button>
              </form>
            )}
          </div>

          {/* Shop */}
          <div className="lg:col-span-2 space-y-3">
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted">SHOP</p>
            <ul className="space-y-2.5 text-brand-ink/85">
              {navItems.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <Link href={`/shop?category=${encodeURIComponent(c.slug)}`} className="hover:underline">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Client Care */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted">CLIENT CARE</p>
            <ul className="space-y-2.5 text-brand-ink/85">
              <li>
                <Link href="/shop" className="hover:underline">
                  Delivery &amp; zones
                </Link>
              </li>
              <li>
                <Link href="/shop" className="hover:underline">
                  Returns &amp; exchanges
                </Link>
              </li>
              <li>
                <Link href="/shop" className="hover:underline">
                  Size guide
                </Link>
              </li>
              <li>
                <a
                  href={`https://wa.me/${(storeConfig?.whatsappNumber ?? brandConfig.contact.whatsappNumber).replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  WhatsApp concierge
                </a>
              </li>
            </ul>
          </div>

          {/* Currency Switcher */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted">CURRENCY</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { code: "NGN", label: "₦ NGN" },
                  ...(storeConfig?.usdEnabled !== false ? [{ code: "USD", label: "$ USD" }] : []),
                  ...(storeConfig?.gbpEnabled !== false ? [{ code: "GBP", label: "£ GBP" }] : []),
                ] as Array<{ code: CurrencyCode; label: string }>
              ).map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCurrency(c.code)}
                  className={`min-h-[36px] px-3 border text-xs transition-colors ${
                    currency === c.code
                      ? "bg-brand-ink text-brand-onInk border-brand-ink font-medium"
                      : "border-brand-border text-brand-ink hover:border-brand-ink"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-brand-muted leading-relaxed pt-1">
              Paystack · Visa · Mastercard · Verve · Bank transfer · USSD
            </p>
          </div>
        </div>

        <div className="border-t border-brand-border">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-brand-muted">
            <p>
              © {new Date().getFullYear()} {brandName} · {brandConfig.contact.city},{" "}
              {brandConfig.contact.country}
            </p>
            <p>Instagram · TikTok · Pinterest</p>
          </div>
        </div>
      </footer>

      {/* Mobile Navigation Drawer (Fixed Overlay = 0 CLS) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-[85vw] max-w-xs bg-brand-canvas p-6 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-brand-border pb-4">
                <span className="font-display text-lg tracking-[0.24em] uppercase">
                  {brandName}
                </span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col">
                <Link
                  href="/shop"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3.5 border-b border-brand-border/60 text-xs tracking-caps uppercase font-medium flex items-center justify-between"
                >
                  Shop All <ArrowRight className="w-4 h-4 text-brand-muted" />
                </Link>
                {navItems.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3.5 border-b border-brand-border/60 text-xs tracking-caps uppercase font-medium flex items-center justify-between"
                  >
                    {cat.name}
                    <ArrowRight className="w-4 h-4 text-brand-muted" />
                  </Link>
                ))}
              </nav>
            </div>
            <p className="text-[11px] text-brand-muted">
              {brandConfig.contact.city}, {brandConfig.contact.country}
            </p>
          </aside>
        </div>
      )}

      {/* Slide-Over Instant Search Overlay (Fixed Overlay = 0 CLS) */}
      {searchOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-x-0 top-0 bg-brand-canvas border-b border-brand-border p-4 sm:p-6">
            <div className="max-w-3xl mx-auto space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearchOpen(false);
                  router.push(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
                }}
                className="flex items-center gap-3 border-b border-brand-ink pb-2"
              >
                <Search className="w-5 h-5 text-brand-muted shrink-0" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${brandName} (e.g. blazer, adire, linen, tote)...`}
                  className="flex-1 text-sm bg-transparent focus:outline-none py-2"
                />
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>

              {searchQuery.trim().length > 1 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-h-[60vh] overflow-y-auto">
                  {(searchResults?.items ?? []).length === 0 ? (
                    <p className="col-span-full text-xs text-brand-muted py-4">
                      No matching pieces found for &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    (searchResults?.items ?? []).map((p) => {
                      const img = p.colorways[0]?.media[0]?.url;
                      const price = p.colorways[0]?.variants[0]?.priceMinor ?? 0;
                      return (
                        <Link
                          key={p.id}
                          href={`/product/${p.slug}`}
                          onClick={() => setSearchOpen(false)}
                          className="group space-y-2"
                        >
                          <div className="aspect-[3/4] bg-brand-surface border border-brand-border overflow-hidden">
                            {img && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={img}
                                alt={p.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <p className="text-xs font-medium truncate">{p.title}</p>
                          <p className="text-xs text-brand-muted tabular-nums">
                            {formatPrice(price)}
                          </p>
                        </Link>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Shopping Bag Drawer (Fixed Overlay = 0 CLS) */}
      {bagOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setBagOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 right-0 w-full max-w-md bg-brand-canvas flex flex-col justify-between">
            <div className="p-5 border-b border-brand-border flex items-center justify-between">
              <h2 className="text-xs tracking-caps uppercase font-medium">
                Your Bag ({bagCount})
              </h2>
              <button
                type="button"
                aria-label="Close shopping bag"
                onClick={() => setBagOpen(false)}
                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Free Shipping Progress Bar */}
            <div className="px-5 py-3 bg-brand-surface border-b border-brand-border space-y-2">
              <p className="text-[11px] text-brand-ink">
                {remainingForFree === 0
                  ? `You've unlocked complimentary ${brandConfig.contact.city} Express Delivery.`
                  : `Add ${formatPrice(remainingForFree)} more for complimentary ${brandConfig.contact.city} Express Delivery.`}
              </p>
              <div className="h-1 bg-brand-border overflow-hidden">
                <div
                  className="h-full bg-brand-ink transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Bag Items */}
            <div className="flex-1 overflow-y-auto p-5 divide-y divide-brand-border">
              {bag.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-3">
                  <p className="font-display text-2xl">Your bag is empty</p>
                  <p className="text-xs text-brand-muted max-w-xs">
                    Explore our latest tailored clothing and accessories crafted in Lagos.
                  </p>
                  <Link
                    href="/shop"
                    onClick={() => setBagOpen(false)}
                    className="mt-2 bg-brand-ink text-brand-onInk px-6 py-3 text-xs tracking-caps uppercase"
                  >
                    Explore Shop
                  </Link>
                </div>
              ) : (
                bag.map((item) => (
                  <div key={item.variantId} className="py-4 flex gap-4">
                    <div
                      className="w-20 aspect-[3/4] shrink-0 border border-brand-border overflow-hidden"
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
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/product/${item.productSlug}`}
                            onClick={() => setBagOpen(false)}
                            className="text-xs font-medium hover:underline block truncate"
                          >
                            {item.productTitle}
                          </Link>
                          <p className="text-[11px] text-brand-muted mt-0.5">
                            {item.colorwayName} · Size {item.size}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Remove item"
                          onClick={() => removeFromBag(item.variantId)}
                          className="text-brand-muted hover:text-brand-ink p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-3">
                        <div className="inline-flex items-center border border-brand-border">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateQty(item.variantId, item.quantity - 1)}
                            className="w-8 h-8 inline-flex items-center justify-center"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => updateQty(item.variantId, item.quantity + 1)}
                            className="w-8 h-8 inline-flex items-center justify-center"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-xs font-medium tabular-nums">
                          {formatPrice(item.unitPriceMinorNgn * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Checkout CTA */}
            {bag.length > 0 && (
              <div className="p-5 border-t border-brand-border space-y-3 bg-brand-canvas">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-brand-muted">Subtotal</span>
                  <span className="font-medium tabular-nums">
                    {formatPrice(bagSubtotalMinorNgn)}
                  </span>
                </div>
                <p className="text-[11px] text-brand-muted">
                  Delivery zones &amp; promo codes calculated at checkout.
                </p>
                <Link
                  href="/checkout"
                  onClick={() => setBagOpen(false)}
                  className="w-full min-h-[48px] bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase font-medium inline-flex items-center justify-center hover:opacity-90"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
