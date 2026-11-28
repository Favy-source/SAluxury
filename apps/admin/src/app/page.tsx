"use client";

import Link from "next/link";
import { Plus, ArrowRight, Shirt, Image as ImageIcon, Truck, FolderTree } from "lucide-react";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useAdminOverview } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function OverviewContent() {
  const { data: overview, isLoading } = useAdminOverview(apiClient);

  const kpis = [
    {
      label: "Published Pieces",
      value: overview ? String(overview.publishedProducts) : "—",
      note: "Live on Web & Mobile",
    },
    {
      label: "Draft Pieces",
      value: overview ? String(overview.draftProducts) : "—",
      note: "Ready to review & publish",
    },
    {
      label: "Low Stock Alerts",
      value: overview ? String(overview.lowStockVariants) : "—",
      note: "Variants with ≤ 3 units left",
    },
    {
      label: "Active Delivery Zones",
      value: overview ? String(overview.shippingZones) : "—",
      note: `Free shipping > ${formatMoney(
        brandConfig.commerce.freeShippingThresholdMinor,
        brandConfig.commerce.defaultCurrency
      )}`,
    },
  ];

  const shortcuts = [
    {
      title: "Upload Products & Galleries",
      desc: "Add clothing & accessories with color swatches, photos, sizes, NGN prices, and stock.",
      href: "/products/new",
      icon: Shirt,
      cta: "Add Product",
    },
    {
      title: "Customize Homepage & Branding",
      desc: "Swap hero campaign banners, announcement bar copy, and WhatsApp concierge live.",
      href: "/cms",
      icon: ImageIcon,
      cta: "Open CMS",
    },
    {
      title: "Manage Departments",
      desc: "Configure Women, Men, Accessories, and seasonal collections with display order.",
      href: "/categories",
      icon: FolderTree,
      cta: "Manage Categories",
    },
    {
      title: "Configure Delivery Zones",
      desc: "Set Lagos Express, Mainland, Nationwide courier, Boutique Pickup, and DHL rates.",
      href: "/shipping",
      icon: Truck,
      cta: "Edit Shipping",
    },
  ];

  return (
    <div className="space-y-8 lg:space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-brand-border pb-6">
        <div>
          <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1">
            {brandConfig.contact.city}, {brandConfig.contact.country} ·{" "}
            {brandConfig.commerce.defaultCurrency}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl">Merchant Overview</h1>
        </div>

        <Link
          href="/products/new"
          className="min-h-[46px] inline-flex items-center justify-center gap-2 bg-brand-ink text-brand-onInk px-5 py-3 text-xs tracking-caps uppercase font-medium hover:opacity-90 shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Product
        </Link>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {kpis.map((stat) => (
          <div
            key={stat.label}
            className="bg-brand-canvas border border-brand-border p-5 min-h-[124px] flex flex-col justify-between"
          >
            <p className="text-[11px] tracking-caps uppercase text-brand-muted">{stat.label}</p>
            <p
              className={`font-display text-3xl tabular-nums ${
                isLoading ? "opacity-40" : ""
              }`}
            >
              {stat.value}
            </p>
            <p className="text-xs text-brand-muted">{stat.note}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {shortcuts.map(({ title, desc, href, icon: Icon, cta }) => (
          <Link
            key={href}
            href={href}
            className="group bg-brand-canvas border border-brand-border p-6 flex flex-col justify-between gap-5 hover:border-brand-ink transition-colors"
          >
            <div className="space-y-2">
              <Icon className="w-5 h-5 text-brand-ink" strokeWidth={1.6} />
              <h2 className="font-display text-2xl">{title}</h2>
              <p className="text-xs text-brand-muted leading-relaxed">{desc}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-caps font-medium group-hover:translate-x-1 transition-transform">
              {cta} <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminShell>
      <OverviewContent />
    </AdminShell>
  );
}
