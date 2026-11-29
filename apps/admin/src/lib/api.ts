import { createApiClient } from "@saluxury/api-client";

/**
 * Admin Studio authenticates via the isolated `saluxury_admin_session` HttpOnly cookie
 * (audience: "admin") with CSRF header protection — completely isolated from storefront sessions.
 */
export const apiClient = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  audience: "admin",
});
