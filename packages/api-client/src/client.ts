import type {
  AcceptInviteInput,
  AdminOrderSummary,
  AdminOverview,
  AuthResponse,
  AuthStatus,
  AuthUser,
  BootstrapOwnerInput,
  Category,
  CheckoutInitializeInput,
  CheckoutInitializeResponse,
  Collection,
  ForgotPasswordInput,
  HealthResponse,
  LoginInput,
  OrderDetail,
  OrderStatus,
  Product,
  ProductListResponse,
  PromoCode,
  RegisterCustomerInput,
  ResetPasswordInput,
  ShippingZone,
  StaffInvitation,
  StaffInviteInput,
  StoreConfig,
  StorefrontSection,
  UpdateStoreConfigInput,
  UploadMediaResponse,
  UpsertCategoryInput,
  UpsertCollectionInput,
  UpsertProductInput,
  UpsertPromoCodeInput,
  UpsertShippingZoneInput,
  UpsertStorefrontSectionInput,
  ValidatePromoInput,
  ValidatePromoResponse,
} from "@saluxury/types";

export interface ApiClientConfig {
  baseUrl: string;
  audience?: "customer" | "admin";
  getToken?: () => string | null | Promise<string | null>;
}

export interface CatalogFilterParams {
  category?: string;
  color?: string;
  size?: string;
  fabric?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  featured?: boolean;
  sort?: "featured" | "newest" | "price_asc" | "price_desc";
  limit?: number;
  offset?: number;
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
    headers.set("X-Requested-With", "saluxury-client");
    if (config.audience) {
      headers.set("X-Session-Scope", config.audience);
    }
    const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
    if (!isFormData && !headers.has("Content-Type") && init?.body) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers,
    });

    if (!res.ok) {
      let body: unknown;
      let msg = `API request failed (${res.status})`;
      try {
        body = await res.json();
        if (
          body &&
          typeof body === "object" &&
          "message" in body &&
          typeof body.message === "string"
        ) {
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
    // Public Storefront
    getHealth: () => request<HealthResponse>("/health"),
    getStorefrontConfig: () => request<StoreConfig>("/api/v1/storefront/config"),
    getCategories: () => request<{ items: Category[] }>("/api/v1/catalog/categories"),
    getCollections: () => request<{ items: Collection[] }>("/api/v1/catalog/collections"),
    getShippingZones: () => request<{ items: ShippingZone[] }>("/api/v1/storefront/shipping-zones"),
    getProducts: (params?: CatalogFilterParams) => {
      const qs = new URLSearchParams();
      if (params?.category) qs.set("category", params.category);
      if (params?.color) qs.set("color", params.color);
      if (params?.size) qs.set("size", params.size);
      if (params?.fabric) qs.set("fabric", params.fabric);
      if (params?.minPrice !== undefined) qs.set("minPrice", String(params.minPrice));
      if (params?.maxPrice !== undefined) qs.set("maxPrice", String(params.maxPrice));
      if (params?.search) qs.set("search", params.search);
      if (params?.featured !== undefined) qs.set("featured", String(params.featured));
      if (params?.sort) qs.set("sort", params.sort);
      if (params?.limit !== undefined) qs.set("limit", String(params.limit));
      if (params?.offset !== undefined) qs.set("offset", String(params.offset));
      const query = qs.toString() ? `?${qs.toString()}` : "";
      return request<ProductListResponse>(`/api/v1/catalog/products${query}`);
    },
    getProductBySlug: (slug: string) => request<Product>(`/api/v1/catalog/products/${slug}`),

    // Checkout & Live Orders
    validatePromo: (input: ValidatePromoInput) =>
      request<ValidatePromoResponse>("/api/v1/checkout/validate-promo", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    initializeCheckout: (input: CheckoutInitializeInput) =>
      request<CheckoutInitializeResponse>("/api/v1/checkout/initialize", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    verifyPayment: (input: { reference: string; provider: "paystack" | "stripe" }) =>
      request<OrderDetail>("/api/v1/checkout/verify", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    getOrderByNumber: (
      orderNumber: string,
      opts?: { email?: string; trackingToken?: string }
    ) => {
      const headers: Record<string, string> = {};
      if (opts?.email) headers["X-Order-Email"] = opts.email;
      if (opts?.trackingToken) headers["X-Order-Token"] = opts.trackingToken;
      return request<OrderDetail>(`/api/v1/orders/${encodeURIComponent(orderNumber)}`, {
        headers,
      });
    },
    getMyOrders: () => request<{ items: OrderDetail[] }>("/api/v1/customer/orders"),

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
        body: JSON.stringify({
          ...input,
          audience: input.audience ?? config.audience ?? "customer",
        }),
      }),
    logout: (allDevices = false) =>
      request<{ message: string }>("/api/v1/auth/logout", {
        method: "POST",
        body: JSON.stringify({
          allDevices,
          audience: config.audience ?? "customer",
        }),
      }),
    registerCustomer: (input: RegisterCustomerInput) =>
      request<AuthResponse>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    acceptInvite: (input: AcceptInviteInput) =>
      request<AuthResponse>("/api/v1/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    forgotPassword: (input: ForgotPasswordInput) =>
      request<{ message: string }>("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    resetPassword: (input: ResetPasswordInput) =>
      request<{ message: string }>("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    getMe: () => request<AuthUser>("/api/v1/auth/me"),

    // Admin Staff & Invitations (OWNER only)
    getAdminStaff: () =>
      request<{ staff: AuthUser[]; invitations: StaffInvitation[] }>("/api/v1/admin/staff"),
    inviteStaff: (input: StaffInviteInput) =>
      request<StaffInvitation>("/api/v1/admin/staff/invite", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    revokeStaffInvitation: (id: string) =>
      request<void>(`/api/v1/admin/staff/invitations/${id}`, { method: "DELETE" }),
    deactivateStaff: (id: string) =>
      request<void>(`/api/v1/admin/staff/${id}`, { method: "DELETE" }),

    // Admin Studio
    getAdminOverview: () => request<AdminOverview>("/api/v1/admin/overview"),
    uploadMedia: (file: File | { uri: string; name: string; type: string }) => {
      const formData = new FormData();
      formData.append("file", file as unknown as Blob);
      return request<UploadMediaResponse>("/api/v1/admin/media/upload", {
        method: "POST",
        body: formData,
      });
    },

    // Admin Categories & Collections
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

    getAdminCollections: () => request<{ items: Collection[] }>("/api/v1/admin/collections"),
    createCollection: (input: UpsertCollectionInput) =>
      request<Collection>("/api/v1/admin/collections", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    deleteCollection: (id: string) =>
      request<void>(`/api/v1/admin/collections/${id}`, { method: "DELETE" }),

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

    // Admin Orders & Customers
    getAdminOrders: () => request<{ items: AdminOrderSummary[] }>("/api/v1/admin/orders"),
    updateOrderStatus: (id: string, status: OrderStatus, trackingNote?: string) =>
      request<AdminOrderSummary>(`/api/v1/admin/orders/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status, trackingNote }),
      }),
    getAdminCustomers: () =>
      request<{
        items: Array<{
          id: string;
          fullName: string;
          email: string;
          phone: string | null;
          orderCount: number;
          createdAt: string;
        }>;
      }>("/api/v1/admin/customers"),

    // Admin Promo Codes
    getAdminPromoCodes: () => request<{ items: PromoCode[] }>("/api/v1/admin/promo-codes"),
    createPromoCode: (input: UpsertPromoCodeInput) =>
      request<PromoCode>("/api/v1/admin/promo-codes", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    deletePromoCode: (id: string) =>
      request<void>(`/api/v1/admin/promo-codes/${id}`, { method: "DELETE" }),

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
