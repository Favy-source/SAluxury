"use client";

import { brandConfig } from "@saluxury/brand-config";
import { useApiHealth } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";

function SettingsContent() {
  const { data: health } = useApiHealth(apiClient);

  return (
    <div className="space-y-6">
      <header className="border-b border-brand-border pb-5">
        <p className="text-xs text-brand-muted mb-1">System & White-Label</p>
        <h1 className="text-2xl sm:text-3xl font-medium">Settings</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-brand-canvas border border-brand-border p-6 space-y-3 text-xs">
          <h2 className="text-sm font-medium">Active Brand Kit</h2>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Store Slug</span>
            <span className="font-mono">{brandConfig.storeSlug}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Brand Name</span>
            <span>{brandConfig.name}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Primary Currency</span>
            <span>{brandConfig.commerce.defaultCurrency}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-brand-muted">Mobile Package</span>
            <span className="font-mono">{brandConfig.mobile.androidPackage}</span>
          </div>
        </section>

        <section className="bg-brand-canvas border border-brand-border p-6 space-y-3 text-xs">
          <h2 className="text-sm font-medium">Cloud Infrastructure</h2>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">API Service</span>
            <span className="font-medium">{health ? "Connected" : "Checking..."}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Cloud PostgreSQL</span>
            <span className="font-medium capitalize">{health?.database ?? "checking"}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-brand-muted">White-Label Cloning</span>
            <span className="text-brand-muted">packages/brand-config + .env</span>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AdminShell>
      <SettingsContent />
    </AdminShell>
  );
}
