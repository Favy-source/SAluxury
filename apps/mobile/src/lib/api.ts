import { Platform } from "react-native";
import Constants from "expo-constants";
import { createApiClient } from "@saluxury/api-client";

function resolveApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // On physical iOS/Android via Expo Go, reuse Expo Metro's LAN host IP automatically
  const hostUri = Constants.expoConfig?.hostUri;
  if (Platform.OS !== "web" && hostUri) {
    const lanHost = hostUri.split(":")[0];
    if (lanHost && lanHost !== "localhost" && lanHost !== "127.0.0.1") {
      return `http://${lanHost}:4000`;
    }
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:4000";
  }

  return "http://localhost:4000";
}

let memoryToken: string | null = null;

export function setMobileAuthToken(token: string | null) {
  memoryToken = token;
}

export function getMobileAuthToken(): string | null {
  return memoryToken;
}

export const apiClient = createApiClient({
  baseUrl: resolveApiBaseUrl(),
  getToken: () => memoryToken,
});
