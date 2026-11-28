import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { colors } from "@saluxury/ui-tokens";
import { useMobileStore } from "@/lib/store";

export default function MobileBagScreen() {
  const router = useRouter();
  const { bag, bagCount, bagSubtotalMinor, updateQty, removeFromBag } = useMobileStore();

  const threshold = brandConfig.commerce.freeShippingThresholdMinor;
  const remaining = Math.max(0, threshold - bagSubtotalMinor);

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      <View className="h-14 px-5 justify-center border-b border-brand-border">
        <Text className="text-lg font-light text-brand-ink">Your Bag ({bagCount})</Text>
      </View>

      <View className="bg-brand-surface border-b border-brand-border px-5 py-3">
        <Text className="text-xs text-brand-ink">
          {remaining === 0
            ? `Complimentary ${brandConfig.contact.city} Express Delivery unlocked.`
            : `Add ${formatMoney(remaining, brandConfig.commerce.defaultCurrency)} more for complimentary ${brandConfig.contact.city} delivery.`}
        </Text>
      </View>

      {bag.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-base font-medium text-brand-ink mb-2">Your Bag is Empty</Text>
          <Text className="text-xs text-brand-muted text-center leading-relaxed mb-6">
            Add tailored pieces to check out via Paystack or international card.
          </Text>
          <Pressable
            onPress={() => router.push("/(tabs)/shop")}
            className="bg-brand-ink px-7 py-3.5"
          >
            <Text className="text-xs uppercase tracking-caps text-white font-medium">
              Shop Collection
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView className="flex-1 px-5">
            {bag.map((item) => (
              <View
                key={item.variantId}
                className="py-4 border-b border-brand-border flex-row gap-4"
              >
                <View
                  className="w-20 aspect-[3/4] border border-brand-border overflow-hidden"
                  style={{ backgroundColor: item.colorwayHex }}
                >
                  {item.imageUrl && (
                    <Image
                      source={{ uri: item.imageUrl }}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  )}
                </View>

                <View className="flex-1 justify-between">
                  <View className="flex-row justify-between gap-2">
                    <View className="flex-1">
                      <Text numberOfLines={1} className="text-xs font-medium text-brand-ink">
                        {item.productTitle}
                      </Text>
                      <Text className="text-[11px] text-brand-muted mt-0.5">
                        {item.colorwayName} · Size {item.size}
                      </Text>
                    </View>
                    <Pressable onPress={() => removeFromBag(item.variantId)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color={colors.muted} />
                    </Pressable>
                  </View>

                  <View className="flex-row items-center justify-between pt-3">
                    <View className="flex-row items-center border border-brand-border">
                      <Pressable
                        onPress={() => updateQty(item.variantId, item.quantity - 1)}
                        className="w-8 h-8 items-center justify-center"
                      >
                        <Ionicons name="remove" size={14} color={colors.ink} />
                      </Pressable>
                      <Text className="w-8 text-center text-xs text-brand-ink">
                        {item.quantity}
                      </Text>
                      <Pressable
                        onPress={() => updateQty(item.variantId, item.quantity + 1)}
                        className="w-8 h-8 items-center justify-center"
                      >
                        <Ionicons name="add" size={14} color={colors.ink} />
                      </Pressable>
                    </View>
                    <Text className="text-xs font-medium text-brand-ink">
                      {formatMoney(
                        item.unitPriceMinor * item.quantity,
                        brandConfig.commerce.defaultCurrency
                      )}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>

          <View className="p-5 border-t border-brand-border bg-brand-canvas gap-3">
            <View className="flex-row justify-between">
              <Text className="text-sm text-brand-muted">Subtotal</Text>
              <Text className="text-sm font-medium text-brand-ink">
                {formatMoney(bagSubtotalMinor, brandConfig.commerce.defaultCurrency)}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/checkout")}
              className="bg-brand-ink py-4 items-center"
            >
              <Text className="text-xs uppercase tracking-caps text-white font-medium">
                Proceed to Checkout
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
