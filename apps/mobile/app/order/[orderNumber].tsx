import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useOrderByNumber } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

export default function MobileOrderTrackingScreen() {
  const router = useRouter();
  const { orderNumber, t } = useLocalSearchParams<{ orderNumber: string; t?: string }>();
  const [emailInput, setEmailInput] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState<string | undefined>(undefined);

  const { data: order, error, refetch } = useOrderByNumber(apiClient, orderNumber ?? "", {
    trackingToken: typeof t === "string" ? t : undefined,
    email: submittedEmail,
  });

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas px-5 pt-6" edges={["top", "bottom"]}>
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
          Order Tracking
        </Text>
        <Text className="text-3xl font-light text-brand-ink mb-2">
          {order?.orderNumber ?? orderNumber}
        </Text>

        {order ? (
          <View className="gap-4 mt-4">
            <View className="bg-brand-surface border border-brand-border p-4">
              <Text className="text-xs text-brand-muted">Current Status</Text>
              <Text className="text-base font-medium text-brand-ink mt-1">
                {order.status.replace(/_/g, " ")}
              </Text>
              <Text className="text-xs text-brand-muted mt-1">{order.shippingZoneName}</Text>
            </View>

            <View className="border border-brand-border p-4 gap-2">
              {order.items.map((item) => (
                <View key={item.id} className="flex-row justify-between">
                  <Text className="text-xs text-brand-ink flex-1 pr-2">
                    {item.productTitle} ({item.size} × {item.quantity})
                  </Text>
                  <Text className="text-xs font-medium text-brand-ink">
                    {formatMoney(
                      item.unitPriceMinor * item.quantity,
                      brandConfig.commerce.defaultCurrency
                    )}
                  </Text>
                </View>
              ))}
            </View>

            <Pressable onPress={() => refetch()} className="border border-brand-ink py-3.5 items-center">
              <Text className="text-xs uppercase tracking-caps text-brand-ink">Refresh Status</Text>
            </Pressable>
          </View>
        ) : error ? (
          <View className="gap-3 mt-4 border border-brand-border p-4 bg-brand-surface">
            <Text className="text-xs text-brand-ink font-medium">Verify your checkout email</Text>
            <Text className="text-xs text-brand-muted">
              Enter the email address used for this order to view live status.
            </Text>
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              value={emailInput}
              onChangeText={setEmailInput}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              className="border border-brand-border bg-brand-canvas px-3 py-2.5 text-sm text-brand-ink"
            />
            <Pressable
              onPress={() => setSubmittedEmail(emailInput.trim())}
              className="bg-brand-ink py-3 items-center"
            >
              <Text className="text-xs uppercase tracking-caps text-white">Verify &amp; Track</Text>
            </Pressable>
          </View>
        ) : (
          <Text className="text-xs text-brand-muted mt-4">Loading live order status...</Text>
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.replace("/(tabs)")}
        className="bg-brand-ink py-4 items-center mb-4"
      >
        <Text className="text-xs uppercase tracking-caps text-white font-medium">
          Continue Shopping
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
