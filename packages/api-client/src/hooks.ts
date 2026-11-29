import { useQuery } from "@tanstack/react-query";
import type { CatalogFilterParams, SaluxuryApiClient } from "./client";

export const queryKeys = {
  health: ["health"] as const,
  storefrontConfig: ["storefront", "config"] as const,
  categories: ["catalog", "categories"] as const,
  collections: ["catalog", "collections"] as const,
  shippingZones: ["storefront", "shipping-zones"] as const,
  products: (filters?: CatalogFilterParams) => ["catalog", "products", filters ?? {}] as const,
  productBySlug: (slug: string) => ["catalog", "product", slug] as const,
  authStatus: ["auth", "status"] as const,
  me: ["auth", "me"] as const,
  adminOverview: ["admin", "overview"] as const,
  adminCategories: ["admin", "categories"] as const,
  adminCollections: ["admin", "collections"] as const,
  adminProducts: (status?: string) => ["admin", "products", status ?? "ALL"] as const,
  adminProduct: (id: string) => ["admin", "product", id] as const,
  adminOrders: ["admin", "orders"] as const,
  adminCustomers: ["admin", "customers"] as const,
  adminPromoCodes: ["admin", "promo-codes"] as const,
  adminStaff: ["admin", "staff"] as const,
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

export function useCollections(client: SaluxuryApiClient) {
  return useQuery({
    queryKey: queryKeys.collections,
    queryFn: () => client.getCollections(),
    staleTime: 60_000,
  });
}

export function useProducts(client: SaluxuryApiClient, filters?: CatalogFilterParams) {
  return useQuery({
    queryKey: queryKeys.products(filters),
    queryFn: () => client.getProducts(filters),
  });
}

export function useProductBySlug(client: SaluxuryApiClient, slug: string) {
  return useQuery({
    queryKey: queryKeys.productBySlug(slug),
    queryFn: () => client.getProductBySlug(slug),
    enabled: Boolean(slug),
  });
}

export function useShippingZones(client: SaluxuryApiClient) {
  return useQuery({
    queryKey: queryKeys.shippingZones,
    queryFn: () => client.getShippingZones(),
    staleTime: 60_000,
  });
}

export function useOrderByNumber(
  client: SaluxuryApiClient,
  orderNumber: string,
  opts?: { email?: string; trackingToken?: string; enabled?: boolean }
) {
  return useQuery({
    queryKey: ["orders", orderNumber, opts?.email ?? "", opts?.trackingToken ?? ""] as const,
    queryFn: () => client.getOrderByNumber(orderNumber, opts),
    enabled: Boolean(orderNumber) && (opts?.enabled ?? true),
    retry: false,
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

export function useAdminCollections(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminCollections,
    queryFn: () => client.getAdminCollections(),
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

export function useAdminOrders(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminOrders,
    queryFn: () => client.getAdminOrders(),
    enabled,
  });
}

export function useAdminCustomers(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminCustomers,
    queryFn: () => client.getAdminCustomers(),
    enabled,
  });
}

export function useAdminPromoCodes(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminPromoCodes,
    queryFn: () => client.getAdminPromoCodes(),
    enabled,
  });
}

export function useAdminStaff(client: SaluxuryApiClient, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminStaff,
    queryFn: () => client.getAdminStaff(),
    enabled,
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
