import { createApiClient } from "@saluxury/api-client";

/**
 * Web Storefront authenticates via the isolated `saluxury_customer_session` HttpOnly cookie
 * (audience: "customer") with CSRF header protection.
 */
export const apiClient = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  audience: "customer",
});
