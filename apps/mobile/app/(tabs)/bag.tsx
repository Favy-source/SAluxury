import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { brandConfig, formatMoney } from "@saluxury/brand-config";

export default function BagScreen() {
  return (
    <SafeAreaView className="flex-1 bg-brand-canvas px-5 pt-6" edges={["top"]}>
      <Text className="text-3xl font-light text-brand-ink mb-2">Shopping Bag</Text>
      <View className="bg-brand-surface border border-brand-border px-4 py-3 mb-6">
        <Text className="text-xs text-brand-muted">
          Complimentary {brandConfig.contact.city} Express Delivery on orders above{" "}
          {formatMoney(
            brandConfig.commerce.freeShippingThresholdMinor,
            brandConfig.commerce.defaultCurrency
          )}
          .
        </Text>
      </View>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="text-base font-medium text-brand-ink mb-2">Your Bag is Empty</Text>
        <Text className="text-xs text-brand-muted text-center leading-relaxed">
          Pieces you add sync automatically with your account for Paystack & international checkout.
        </Text>
      </View>
    </SafeAreaView>
  );
}
