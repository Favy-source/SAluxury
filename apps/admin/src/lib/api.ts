import { createApiClient } from "@saluxury/api-client";

export const ADMIN_TOKEN_KEY = "saluxury_admin_token";

export function getStoredAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ADMIN_TOKEN_KEY);
}

export const apiClient = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  getToken: getStoredAdminToken,
});
