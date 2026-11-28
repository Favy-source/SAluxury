import type {
  AdminOverview,
  AuthResponse,
  AuthStatus,
  AuthUser,
  BootstrapOwnerInput,
  Category,
  HealthResponse,
  LoginInput,
  Product,
  ShippingZone,
  StoreConfig,
  StorefrontSection,
  UpdateStoreConfigInput,
  UploadMediaResponse,
  UpsertCategoryInput,
  UpsertProductInput,
  UpsertShippingZoneInput,
  UpsertStorefrontSectionInput,
} from "@saluxury/types";

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => string | null | Promise<string | null>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function createApiClient(config: ApiClientConfig) {
  const baseUrl = config.baseUrl.replace(/\/$/, "");

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = config.getToken ? await config.getToken() : null;
    const headers = new Headers(init?.headers);
    const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
    if (!isFormData && !headers.has("Content-Type") && init?.body) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (!res.ok) {
      let body: unknown;
      let msg = `API request failed (${res.status})`;
      try {
        body = await res.json();
        if (body && typeof body === "object" && "message" in body && typeof body.message === "string") {
          msg = body.message;
        }
      } catch {
        body = await res.text();
      }
      throw new ApiError(res.status, msg, body);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  }

  return {
    baseUrl,
    // Public
    getHealth: () => request<HealthResponse>("/health"),
    getStorefrontConfig: () => request<StoreConfig>("/api/v1/storefront/config"),
    getCategories: () => request<{ items: Category[] }>("/api/v1/catalog/categories"),
    getShippingZones: () => request<{ items: ShippingZone[] }>("/api/v1/storefront/shipping-zones"),
    getProducts: (params?: { category?: string; search?: string; featured?: boolean }) => {
      const qs = new URLSearchParams();
      if (params?.category) qs.set("category", params.category);
      if (params?.search) qs.set("search", params.search);
      if (params?.featured !== undefined) qs.set("featured", String(params.featured));
      const query = qs.toString() ? `?${qs.toString()}` : "";
      return request<{ items: Product[]; total: number }>(`/api/v1/catalog/products${query}`);
    },
    getProductBySlug: (slug: string) => request<Product>(`/api/v1/catalog/products/${slug}`),

    // Auth
    getAuthStatus: () => request<AuthStatus>("/api/v1/auth/status"),
    bootstrapOwner: (input: BootstrapOwnerInput) =>
      request<AuthResponse>("/api/v1/auth/bootstrap-owner", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    login: (input: LoginInput) =>
      request<AuthResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    getMe: () => request<AuthUser>("/api/v1/auth/me"),

    // Admin Studio
    getAdminOverview: () => request<AdminOverview>("/api/v1/admin/overview"),
    uploadMedia: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<UploadMediaResponse>("/api/v1/admin/media/upload", {
        method: "POST",
        body: formData,
      });
    },

    // Admin Categories
    getAdminCategories: () => request<{ items: Category[] }>("/api/v1/admin/categories"),
    createCategory: (input: UpsertCategoryInput) =>
      request<Category>("/api/v1/admin/categories", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateCategory: (id: string, input: UpsertCategoryInput) =>
      request<Category>(`/api/v1/admin/categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    deleteCategory: (id: string) =>
      request<void>(`/api/v1/admin/categories/${id}`, { method: "DELETE" }),

    // Admin Products
    getAdminProducts: (status?: string) => {
      const q = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
      return request<{ items: Product[]; total: number }>(`/api/v1/admin/products${q}`);
    },
    getAdminProduct: (id: string) => request<Product>(`/api/v1/admin/products/${id}`),
    createProduct: (input: UpsertProductInput) =>
      request<Product>("/api/v1/admin/products", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateProduct: (id: string, input: UpsertProductInput) =>
      request<Product>(`/api/v1/admin/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    deleteProduct: (id: string) =>
      request<void>(`/api/v1/admin/products/${id}`, { method: "DELETE" }),

    // Admin Storefront CMS
    getAdminStoreConfig: () => request<StoreConfig>("/api/v1/admin/store-config"),
    updateStoreConfig: (input: UpdateStoreConfigInput) =>
      request<StoreConfig>("/api/v1/admin/store-config", {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    createStorefrontSection: (input: UpsertStorefrontSectionInput) =>
      request<StorefrontSection>("/api/v1/admin/store-config/sections", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateStorefrontSection: (id: string, input: UpsertStorefrontSectionInput) =>
      request<StorefrontSection>(`/api/v1/admin/store-config/sections/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    deleteStorefrontSection: (id: string) =>
      request<void>(`/api/v1/admin/store-config/sections/${id}`, { method: "DELETE" }),

    // Admin Shipping Zones
    getAdminShippingZones: () => request<{ items: ShippingZone[] }>("/api/v1/admin/shipping-zones"),
    createShippingZone: (input: UpsertShippingZoneInput) =>
      request<ShippingZone>("/api/v1/admin/shipping-zones", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateShippingZone: (id: string, input: UpsertShippingZoneInput) =>
      request<ShippingZone>(`/api/v1/admin/shipping-zones/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    deleteShippingZone: (id: string) =>
      request<void>(`/api/v1/admin/shipping-zones/${id}`, { method: "DELETE" }),
  };
}

export type SaluxuryApiClient = ReturnType<typeof createApiClient>;
