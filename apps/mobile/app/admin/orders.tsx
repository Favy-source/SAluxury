import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import type { OrderStatus } from "@saluxury/types";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { queryKeys, useAdminOrders } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PAID: "PROCESSING",
  PROCESSING: "DISPATCHED",
  DISPATCHED: "DELIVERED",
};

export default function MobileAdminOrdersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useAdminOrders(apiClient);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const orders = data?.items ?? [];

  async function advanceStatus(id: string, nextStatus: OrderStatus) {
    setUpdatingId(id);
    try {
      await apiClient.updateOrderStatus(id, nextStatus);
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminOrders });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminOverview });
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-surface" edges={["top", "bottom"]}>
      <View className="h-14 px-4 flex-row items-center justify-between bg-brand-canvas border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-sm tracking-[0.16em] uppercase font-medium text-brand-ink">
          Orders ({orders.length})
        </Text>
        <Pressable onPress={() => refetch()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="refresh-outline" size={20} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView className="flex-1 p-4">
        {isLoading ? (
          <View className="h-40 bg-brand-canvas border border-brand-border" />
        ) : orders.length === 0 ? (
          <View className="bg-brand-canvas border border-brand-border p-10 items-center">
            <Text className="text-sm font-medium text-brand-ink mb-1">No live orders yet</Text>
            <Text className="text-xs text-brand-muted text-center">
              Customer orders placed on Web or Mobile will appear here for one-tap fulfilment.
            </Text>
          </View>
        ) : (
          <View className="gap-3 pb-10">
            {orders.map((order) => {
              const next = NEXT_STATUS[order.status];
              return (
                <View
                  key={order.id}
                  className="bg-brand-canvas border border-brand-border p-4 gap-3"
                >
                  <View className="flex-row items-start justify-between">
                    <View>
                      <Text className="text-xs font-mono font-semibold text-brand-ink">
                        {order.orderNumber}
                      </Text>
                      <Text className="text-xs text-brand-ink mt-0.5">{order.customerName}</Text>
                      <Text className="text-[11px] text-brand-muted">{order.shippingZoneName}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-xs font-semibold text-brand-ink">
                        {formatMoney(order.totalMinor, brandConfig.commerce.defaultCurrency)}
                      </Text>
                      <View className="mt-1 px-2 py-0.5 border border-brand-border bg-brand-surface">
                        <Text className="text-[10px] uppercase text-brand-ink">
                          {order.status.replace(/_/g, " ")}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {next && (
                    <Pressable
                      disabled={updatingId === order.id}
                      onPress={() => advanceStatus(order.id, next)}
                      className="bg-brand-ink py-3 items-center"
                    >
                      <Text className="text-[11px] uppercase tracking-caps text-white font-medium">
                        {updatingId === order.id
                          ? "Updating..."
                          : `Mark as ${next.replace(/_/g, " ")}`}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
