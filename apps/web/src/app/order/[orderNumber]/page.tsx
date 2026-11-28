"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, Package, Truck, Home as HomeIcon } from "lucide-react";
import type { OrderDetail } from "@saluxury/types";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { apiClient } from "@/lib/api";
import { StorefrontChrome } from "@/components/StorefrontChrome";
import { useStorefront } from "@/lib/store";

const TIMELINE = [
  { key: "PAID", label: "Confirmed", icon: CheckCircle2 },
  { key: "PROCESSING", label: "Preparing", icon: Package },
  { key: "DISPATCHED", label: "Out for delivery", icon: Truck },
  { key: "DELIVERED", label: "Delivered", icon: HomeIcon },
];

const STATUS_INDEX: Record<string, number> = {
  PENDING_PAYMENT: -1,
  PAID: 0,
  PROCESSING: 1,
  DISPATCHED: 2,
  DELIVERED: 3,
};

function OrderTrackerContent() {
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const { clearBag } = useStorefront();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      const provider = searchParams.get("provider") as "paystack" | "stripe" | null;
      const reference = searchParams.get("reference") || searchParams.get("session_id");

      try {
        if (provider && reference) {
          const verified = await apiClient.verifyPayment({ reference, provider });
          if (active) {
            setOrder(verified);
            clearBag();
          }
        } else if (params.orderNumber && params.orderNumber !== "verify") {
          const fetched = await apiClient.getOrderByNumber(params.orderNumber);
          if (active) setOrder(fetched);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load order details.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [params.orderNumber, searchParams, clearBag]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="h-80 bg-brand-surface animate-pulse" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl">Order status unavailable</h1>
        <p className="text-xs text-brand-muted">{error || "We could not locate that order."}</p>
        <Link
          href="/shop"
          className="inline-flex items-center justify-center min-h-[44px] px-7 bg-brand-ink text-white text-xs tracking-caps uppercase"
        >
          Continue Shopping
        </Link>
      </div>
    );
  }

  const activeIdx = STATUS_INDEX[order.status] ?? 0;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-brand-border pb-6 space-y-2">
        <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
          Order {order.orderNumber}
        </p>
        <h1 className="font-display text-4xl font-normal">
          {order.status === "PAID"
            ? `Thank you, ${order.customerName.split(" ")[0]}`
            : `Order ${order.status.replace(/_/g, " ").toLowerCase()}`}
        </h1>
        <p className="text-xs text-brand-muted">
          Confirmation sent to {order.customerEmail}
          {order.whatsappUpdates ? ` · WhatsApp updates enabled (${order.customerPhone})` : ""}
        </p>
      </div>

      {/* 4-Stage Status Timeline */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {TIMELINE.map(({ key, label, icon: Icon }, idx) => {
          const reached = activeIdx >= idx;
          return (
            <div
              key={key}
              className={`border p-4 space-y-2 ${
                reached
                  ? "border-brand-ink bg-brand-canvas"
                  : "border-brand-border bg-brand-surface/50 opacity-60"
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.6} />
              <p className="text-xs font-medium">{label}</p>
            </div>
          );
        })}
      </div>

      {/* Itemized Receipt */}
      <div className="border border-brand-border bg-brand-canvas p-6 space-y-4 text-xs">
        <p className="text-[10px] tracking-editorial uppercase text-brand-muted">Items</p>
        <div className="divide-y divide-brand-border/70">
          {order.items.map((item) => (
            <div key={item.id} className="py-3 flex justify-between gap-4">
              <div>
                <p className="font-medium">{item.productTitle}</p>
                <p className="text-brand-muted">
                  {item.colorwayName} · Size {item.size} · Qty {item.quantity}
                </p>
              </div>
              <span className="font-medium tabular-nums">
                {formatMoney(
                  item.unitPriceMinor * item.quantity,
                  brandConfig.commerce.defaultCurrency
                )}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-brand-border pt-4 space-y-2">
          <div className="flex justify-between">
            <span className="text-brand-muted">Delivery ({order.shippingZoneName})</span>
            <span className="tabular-nums">
              {order.shippingFeeMinor === 0
                ? "Complimentary"
                : formatMoney(order.shippingFeeMinor, brandConfig.commerce.defaultCurrency)}
            </span>
          </div>
          <div className="flex justify-between text-sm font-medium pt-2 border-t border-brand-border">
            <span>Total Paid</span>
            <span className="tabular-nums">
              {formatMoney(order.totalMinor, brandConfig.commerce.defaultCurrency)}
            </span>
          </div>
        </div>
      </div>

      <Link
        href="/shop"
        className="inline-flex items-center justify-center min-h-[46px] px-7 bg-brand-ink text-brand-onInk text-xs tracking-caps uppercase"
      >
        Continue Shopping
      </Link>
    </div>
  );
}

export default function OrderPage() {
  return (
    <StorefrontChrome>
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-16">
            <div className="h-80 bg-brand-surface animate-pulse" />
          </div>
        }
      >
        <OrderTrackerContent />
      </Suspense>
    </StorefrontChrome>
  );
}
