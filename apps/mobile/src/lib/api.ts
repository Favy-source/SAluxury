import { Platform } from "react-native";
import { createApiClient } from "@saluxury/api-client";

// On Android Emulator, host machine localhost is reachable via 10.0.2.2
const defaultBaseUrl =
  Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000";

let memoryToken: string | null = null;

export function setMobileAuthToken(token: string | null) {
  memoryToken = token;
}

export function getMobileAuthToken(): string | null {
  return memoryToken;
}

export const apiClient = createApiClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? defaultBaseUrl,
  getToken: () => memoryToken,
});
