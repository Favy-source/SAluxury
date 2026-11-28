"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { OrderStatus } from "@saluxury/types";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { queryKeys, useAdminOrders } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

function OrdersContent() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminOrders(apiClient);
  const orders = data?.items ?? [];

  async function handleStatusChange(id: string, status: OrderStatus) {
    await apiClient.updateOrderStatus(id, status);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminOrders });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminOverview });
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-brand-border pb-5">
        <p className="text-xs text-brand-muted mb-1">Fulfilment</p>
        <h1 className="text-2xl sm:text-3xl font-medium">Orders</h1>
      </header>

      <div className="bg-brand-canvas border border-brand-border">
        {isLoading ? (
          <div className="h-56 animate-pulse" />
        ) : orders.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium">No live orders yet</p>
            <p className="text-xs text-brand-muted">
              Orders checked out via Web or Mobile will appear here with real-time fulfilment status
              controls.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-brand-border text-brand-muted">
                <tr>
                  <th className="py-3 px-5 font-normal">Order</th>
                  <th className="py-3 px-4 font-normal">Customer</th>
                  <th className="py-3 px-4 font-normal hidden md:table-cell">Delivery Zone</th>
                  <th className="py-3 px-4 font-normal">Status</th>
                  <th className="py-3 px-5 font-normal text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/70">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3.5 px-5 font-mono font-medium">{order.orderNumber}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{order.customerName}</p>
                      <p className="text-[11px] text-brand-muted">{order.customerEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 text-brand-muted hidden md:table-cell">
                      {order.shippingZoneName}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleStatusChange(order.id, e.target.value as OrderStatus)
                        }
                        className="min-h-[34px] border border-brand-border bg-brand-canvas px-2 text-xs"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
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
    </div>
  );
}

export default function OrdersPage() {
  return (
    <AdminShell>
      <OrdersContent />
    </AdminShell>
  );
}
