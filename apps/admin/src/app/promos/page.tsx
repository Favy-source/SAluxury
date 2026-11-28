"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { queryKeys, useAdminPromoCodes } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function PromosContent() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminPromoCodes(apiClient);
  const promos = data?.items ?? [];

  const [code, setCode] = useState("");
  const [type, setType] = useState<"PERCENTAGE" | "FIXED_MINOR">("PERCENTAGE");
  const [value, setValue] = useState("10");
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.createPromoCode({
        code: code.trim().toUpperCase(),
        type,
        value: type === "FIXED_MINOR" ? Math.round(Number(value) * 100) : Math.round(Number(value)),
        isActive: true,
      });
      setCode("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminPromoCodes });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await apiClient.deletePromoCode(id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminPromoCodes });
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-brand-border pb-5">
        <p className="text-xs text-brand-muted mb-1">Promotions</p>
        <h1 className="text-2xl sm:text-3xl font-medium">Promo codes</h1>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 bg-brand-canvas border border-brand-border p-5 space-y-4"
        >
          <h2 className="text-sm font-medium">Create promo code</h2>
          <div className="space-y-1">
            <label className="block text-xs text-brand-muted">Code *</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. ATELIER10"
              className="w-full min-h-[42px] border border-brand-border px-3 text-sm font-mono uppercase"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs text-brand-muted">Discount type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as "PERCENTAGE" | "FIXED_MINOR")}
                className="w-full min-h-[42px] border border-brand-border px-2.5 text-xs bg-brand-canvas"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED_MINOR">Fixed Amount (₦)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-brand-muted">
                {type === "PERCENTAGE" ? "Percent (%)" : "Amount (₦)"}
              </label>
              <input
                required
                type="number"
                min={1}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full min-h-[42px] border border-brand-border px-3 text-sm tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] bg-brand-ink text-brand-onInk text-xs font-medium inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> {saving ? "Creating..." : "Create promo code"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {isLoading ? (
            <div className="h-44 bg-brand-canvas border border-brand-border animate-pulse" />
          ) : promos.length === 0 ? (
            <div className="bg-brand-canvas border border-brand-border p-8 text-center text-xs text-brand-muted">
              No active promo codes yet.
            </div>
          ) : (
            promos.map((p) => (
              <div
                key={p.id}
                className="bg-brand-canvas border border-brand-border p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-mono font-semibold">{p.code}</p>
                  <p className="text-xs text-brand-muted">
                    {p.type === "PERCENTAGE"
                      ? `${p.value}% off`
                      : `${formatMoney(p.value, brandConfig.commerce.defaultCurrency)} off`}{" "}
                    · Used {p.usedCount} times
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(p.id)}
                  className="min-h-[38px] px-3 border border-brand-border text-red-700 hover:bg-red-50"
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

export default function PromosPage() {
  return (
    <AdminShell>
      <PromosContent />
    </AdminShell>
  );
}
