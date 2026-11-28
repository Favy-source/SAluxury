"use client";

import Link from "next/link";
import { Plus, ArrowRight } from "lucide-react";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useAdminOverview } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";
import { useAdminAuth } from "@/lib/auth";

const STATUS_STYLE: Record<string, string> = {
  PAID: "bg-indigo-50 text-indigo-800 border-indigo-200",
  PROCESSING: "bg-amber-50 text-amber-800 border-amber-200",
  DISPATCHED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PENDING_PAYMENT: "bg-red-50 text-red-800 border-red-200",
  DELIVERED: "bg-stone-100 text-stone-700 border-stone-200",
  CANCELLED: "bg-stone-100 text-stone-500 border-stone-200",
  REFUNDED: "bg-stone-100 text-stone-500 border-stone-200",
};

function OverviewContent() {
  const { user } = useAdminAuth();
  const { data: overview, isLoading } = useAdminOverview(apiClient);

  const kpis = [
    {
      label: "Revenue",
      value: overview ? formatMoney(overview.revenueMinor, brandConfig.commerce.defaultCurrency) : "—",
      note: "Live paid orders",
    },
    {
      label: "Orders",
      value: overview ? String(overview.ordersCount) : "—",
      note: "All-time recorded orders",
    },
    {
      label: "Average Order",
      value: overview
        ? formatMoney(overview.averageOrderMinor, brandConfig.commerce.defaultCurrency)
        : "—",
      note: `${overview?.publishedProducts ?? 0} published products`,
    },
    {
      label: "To Fulfil",
      value: overview ? String(overview.toFulfilCount) : "—",
      note: "Paid & preparing queue",
    },
  ];

  const firstName = user?.fullName?.split(" ")[0] ?? "Director";

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-brand-muted mb-1">Good day, {firstName}</p>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight">Overview</h1>
        </div>

        <Link
          href="/products/new"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-brand-ink text-brand-onInk px-5 py-2.5 text-xs font-medium hover:opacity-90 shrink-0"
        >
          <Plus className="w-4 h-4" />
          New product
        </Link>
      </header>

      {/* 4 KPI Cards (matches Mockup Page 1, fixed height for 0 CLS) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((stat) => (
          <div
            key={stat.label}
            className="bg-brand-canvas border border-brand-border p-5 min-h-[118px] flex flex-col justify-between"
          >
            <p className="text-[11px] tracking-caps uppercase text-brand-muted">{stat.label}</p>
            <p className={`text-2xl font-semibold tabular-nums ${isLoading ? "opacity-40" : ""}`}>
              {stat.value}
            </p>
            <p className="text-xs text-brand-muted">{stat.note}</p>
          </div>
        ))}
      </section>

      {/* Recent Orders + Low Stock & Quick Actions (matches Mockup Page 1) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Recent Orders Table */}
        <div className="xl:col-span-8 bg-brand-canvas border border-brand-border">
          <div className="px-5 py-4 border-b border-brand-border flex items-center justify-between">
            <h2 className="text-sm font-medium">Recent orders</h2>
            <Link href="/orders" className="text-xs text-brand-muted hover:text-brand-ink">
              View all
            </Link>
          </div>

          {!overview || overview.recentOrders.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium">No customer orders yet</p>
              <p className="text-xs text-brand-muted max-w-sm mx-auto">
                Live orders placed on the Web storefront and Mobile app will stream here in real
                time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-brand-border text-brand-muted">
                  <tr>
                    <th className="py-3 px-5 font-normal">Order</th>
                    <th className="py-3 px-4 font-normal">Customer</th>
                    <th className="py-3 px-4 font-normal hidden sm:table-cell">Zone</th>
                    <th className="py-3 px-4 font-normal">Status</th>
                    <th className="py-3 px-5 font-normal text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/70">
                  {overview.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-brand-surface/50">
                      <td className="py-3.5 px-5 font-medium font-mono">{order.orderNumber}</td>
                      <td className="py-3.5 px-4">{order.customerName}</td>
                      <td className="py-3.5 px-4 text-brand-muted hidden sm:table-cell">
                        {order.shippingZoneName}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] border ${
                            STATUS_STYLE[order.status] ?? "bg-stone-100 text-stone-700"
                          }`}
                        >
                          {order.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-medium tabular-nums">
                        {formatMoney(order.totalMinor, brandConfig.commerce.defaultCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Low Stock + Quick Actions */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-brand-canvas border border-brand-border">
            <div className="px-5 py-4 border-b border-brand-border flex items-center justify-between">
              <h2 className="text-sm font-medium">Low stock</h2>
              <span className="text-[11px] text-brand-accent font-medium tabular-nums">
                {overview?.lowStockItems.length ?? 0} SKUs ≤ 2
              </span>
            </div>

            {!overview || overview.lowStockItems.length === 0 ? (
              <p className="p-5 text-xs text-brand-muted">
                All published sizes are healthy in stock (or no SKUs uploaded yet).
              </p>
            ) : (
              <div className="divide-y divide-brand-border/70">
                {overview.lowStockItems.map((item) => (
                  <Link
                    key={item.variantId}
                    href={`/products/${item.productId}`}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-brand-surface/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-9 shrink-0 border border-brand-border overflow-hidden"
                        style={{ backgroundColor: item.colorwayHex }}
                      >
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.productTitle}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{item.productTitle}</p>
                        <p className="text-[11px] text-brand-muted truncate">
                          {item.colorwayName} · {item.size}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        item.stockQty === 0 ? "text-brand-accent" : "text-brand-ink"
                      }`}
                    >
                      {item.stockQty}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-brand-canvas border border-brand-border p-5 space-y-3">
            <h2 className="text-sm font-medium">Quick actions</h2>
            <div className="space-y-2">
              {[
                { label: "Run 6-step store setup wizard", href: "/setup" },
                { label: "Change homepage banner", href: "/cms" },
                { label: "Create promo code", href: "/promos" },
                { label: "Edit delivery fees", href: "/shipping" },
                { label: "Manage categories & collections", href: "/categories" },
              ].map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="min-h-[40px] border border-brand-border px-3.5 py-2 flex items-center justify-between text-xs hover:border-brand-ink transition-colors"
                >
                  <span>{action.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-brand-muted" />
                </Link>
              ))}
            </div>
          </div>
        </div>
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
