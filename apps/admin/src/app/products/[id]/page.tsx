"use client";

import { useParams } from "next/navigation";
import { useAdminProduct } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { ProductForm } from "@/components/product-form";
import { apiClient } from "@/lib/api";

function EditProductContent() {
  const params = useParams<{ id: string }>();
  const { data: product, isLoading } = useAdminProduct(apiClient, params.id);

  if (isLoading) {
    return <div className="min-h-[480px] bg-brand-canvas border border-brand-border animate-pulse" />;
  }

  if (!product) {
    return (
      <div className="bg-brand-canvas border border-brand-border p-10 text-center text-sm text-brand-muted">
        Product not found.
      </div>
    );
  }

  return <ProductForm initialProduct={product} />;
}

export default function EditProductPage() {
  return (
    <AdminShell>
      <EditProductContent />
    </AdminShell>
  );
}
