"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { queryKeys, useAdminShippingZones } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function ShippingContent() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminShippingZones(apiClient);
  const zones = data?.items ?? [];

  const [name, setName] = useState("");
  const [regionCode, setRegionCode] = useState("NG-LA");
  const [feeNaira, setFeeNaira] = useState("5000");
  const [estimatedDays, setEstimatedDays] = useState("Same Day – 24 Hours");
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.createShippingZone({
        name: name.trim(),
        regionCode: regionCode.trim().toUpperCase(),
        feeMinor: Math.round(Number(feeNaira || 0) * 100),
        estimatedDays: estimatedDays.trim(),
        isActive: true,
        sortOrder: zones.length,
      });
      setName("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminShippingZones });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await apiClient.deleteShippingZone(id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminShippingZones });
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-brand-border pb-6">
        <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1">Logistics</p>
        <h1 className="font-display text-3xl sm:text-4xl">Nigerian & International Delivery Zones</h1>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 bg-brand-canvas border border-brand-border p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-xs uppercase tracking-caps font-medium text-brand-muted">
            Add Delivery Zone
          </h2>
          <div className="space-y-1.5">
            <label className="block text-xs text-brand-muted">Zone Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Lagos Island Express (VI / Ikoyi / Lekki)"
              className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Region Code *</label>
              <input
                required
                value={regionCode}
                onChange={(e) => setRegionCode(e.target.value)}
                placeholder="NG-LA-ISL"
                className="w-full min-h-[44px] border border-brand-border px-3 text-sm font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-muted">Fee (₦) *</label>
              <input
                required
                type="number"
                min={0}
                value={feeNaira}
                onChange={(e) => setFeeNaira(e.target.value)}
                className="w-full min-h-[44px] border border-brand-border px-3 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-brand-muted">Estimated Delivery Window *</label>
            <input
              required
              value={estimatedDays}
              onChange={(e) => setEstimatedDays(e.target.value)}
              placeholder="e.g. Same Day – 24 Hours"
              className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] bg-brand-ink text-brand-onInk text-xs uppercase tracking-caps font-medium inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> {saving ? "Saving..." : "Add Delivery Zone"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {isLoading ? (
            <div className="h-48 bg-brand-canvas border border-brand-border animate-pulse" />
          ) : zones.length === 0 ? (
            <div className="bg-brand-canvas border border-brand-border p-8 text-center text-xs text-brand-muted">
              No delivery zones configured yet.
            </div>
          ) : (
            zones.map((zone) => (
              <div
                key={zone.id}
                className="bg-brand-canvas border border-brand-border p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium">{zone.name}</p>
                  <p className="text-xs text-brand-muted">
                    <span className="font-medium text-brand-ink tabular-nums">
                      {zone.feeMinor === 0
                        ? "Complimentary"
                        : formatMoney(zone.feeMinor, brandConfig.commerce.defaultCurrency)}
                    </span>{" "}
                    · {zone.estimatedDays} · <span className="font-mono">{zone.regionCode}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(zone.id)}
                  className="min-h-[40px] px-3 text-red-700 hover:bg-red-50 border border-brand-border shrink-0"
                  aria-label={`Delete ${zone.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShippingPage() {
  return (
    <AdminShell>
      <ShippingContent />
    </AdminShell>
  );
}
