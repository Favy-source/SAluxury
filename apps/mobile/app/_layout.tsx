import "../global.css";
import { useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { MobileStoreProvider } from "@/lib/store";

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      })
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <MobileStoreProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="auth/register" />
            <Stack.Screen name="auth/login" />
            <Stack.Screen name="product/[slug]" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="order/[orderNumber]" />
            <Stack.Screen name="search" />
            <Stack.Screen name="admin/index" />
            <Stack.Screen name="admin/new-product" />
            <Stack.Screen name="admin/orders" />
            <Stack.Screen name="admin/product/[id]" />
          </Stack>
        </MobileStoreProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
