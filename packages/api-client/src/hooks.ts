import { useQuery } from "@tanstack/react-query";
import type { SaluxuryApiClient } from "./client";

export const queryKeys = {
  health: ["health"] as const,
  storefrontConfig: ["storefront", "config"] as const,
  categories: ["catalog", "categories"] as const,
  shippingZones: ["storefront", "shipping-zones"] as const,
  products: (filters?: { category?: string; search?: string; featured?: boolean }) =>
    ["catalog", "products", filters ?? {}] as const,
  productBySlug: (slug: string) => ["catalog", "product", slug] as const,
  authStatus: ["auth", "status"] as const,
  me: ["auth", "me"] as const,
  adminOverview: ["admin", "overview"] as const,
  adminCategories: ["admin", "categories"] as const,
  adminProducts: (status?: string) => ["admin", "products", status ?? "ALL"] as const,
  adminProduct: (id: string) => ["admin", "product", id] as const,
  adminStoreConfig: ["admin", "store-config"] as const,
  adminShippingZones: ["admin", "shipping-zones"] as const,
};

export function useApiHealth(client: SaluxuryApiClient) {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: () => client.getHealth(),
    retry: 1,
  });
}

export function useStorefrontConfig(client: SaluxuryApiClient) {
  return useQuery({
    queryKey: queryKeys.storefrontConfig,
    queryFn: () => client.getStorefrontConfig(),
    staleTime: 60_000,
  });
}

export function useCategories(client: SaluxuryApiClient) {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => client.getCategories(),
    staleTime: 60_000,
  });
}

export function useProducts(
  client: SaluxuryApiClient,
  filters?: { category?: string; search?: string; featured?: boolean }
) {
  return useQuery({
    queryKey: queryKeys.products(filters),
    queryFn: () => client.getProducts(filters),
  });
}

export function useAdminOverview(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminOverview,
    queryFn: () => client.getAdminOverview(),
    enabled,
  });
}

export function useAdminCategories(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminCategories,
    queryFn: () => client.getAdminCategories(),
    enabled,
  });
}

export function useAdminProducts(client: SaluxuryApiClient, status?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminProducts(status),
    queryFn: () => client.getAdminProducts(status),
    enabled,
  });
}

export function useAdminProduct(client: SaluxuryApiClient, id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminProduct(id),
    queryFn: () => client.getAdminProduct(id),
    enabled: enabled && Boolean(id),
  });
}

export function useAdminStoreConfig(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminStoreConfig,
    queryFn: () => client.getAdminStoreConfig(),
    enabled,
  });
}

export function useAdminShippingZones(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminShippingZones,
    queryFn: () => client.getAdminShippingZones(),
    enabled,
  });
}
