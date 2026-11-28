"use client";

import { useAdminCustomers } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function CustomersContent() {
  const { data, isLoading } = useAdminCustomers(apiClient);
  const customers = data?.items ?? [];

  return (
    <div className="space-y-6">
      <header className="border-b border-brand-border pb-5">
        <p className="text-xs text-brand-muted mb-1">Clientele</p>
        <h1 className="text-2xl sm:text-3xl font-medium">Customers</h1>
      </header>

      <div className="bg-brand-canvas border border-brand-border">
        {isLoading ? (
          <div className="h-48 animate-pulse" />
        ) : customers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium">No registered customers yet</p>
            <p className="text-xs text-brand-muted">
              Shoppers who create an account on Web or Mobile will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-brand-border text-brand-muted">
                <tr>
                  <th className="py-3 px-5 font-normal">Name</th>
                  <th className="py-3 px-4 font-normal">Email</th>
                  <th className="py-3 px-4 font-normal hidden sm:table-cell">WhatsApp / Phone</th>
                  <th className="py-3 px-5 font-normal text-right">Orders</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/70">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3.5 px-5 font-medium">{c.fullName}</td>
                    <td className="py-3.5 px-4 text-brand-muted">{c.email}</td>
                    <td className="py-3.5 px-4 text-brand-muted hidden sm:table-cell">
                      {c.phone || "—"}
                    </td>
                    <td className="py-3.5 px-5 text-right tabular-nums">{c.orderCount}</td>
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

export default function CustomersPage() {
  return (
    <AdminShell>
      <CustomersContent />
    </AdminShell>
  );
}
