import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { colors } from "@saluxury/ui-tokens";
import { useMobileStore } from "@/lib/store";

export default function MobileSavedScreen() {
  const router = useRouter();
  const { savedProducts, toggleSaved } = useMobileStore();

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      <View className="h-14 px-5 justify-center border-b border-brand-border">
        <Text className="text-lg font-light text-brand-ink">Saved ({savedProducts.length})</Text>
      </View>

      {savedProducts.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-base font-medium text-brand-ink mb-2">Your Wishlist is Empty</Text>
          <Text className="text-xs text-brand-muted text-center leading-relaxed mb-6">
            Tap the heart on any piece to curate your personal wardrobe.
          </Text>
          <Pressable
            onPress={() => router.push("/(tabs)/shop")}
            className="bg-brand-ink px-7 py-3.5"
          >
            <Text className="text-xs uppercase tracking-caps text-white font-medium">
              Explore Shop
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView className="flex-1 px-4 pt-4">
          <View className="flex-row flex-wrap justify-between gap-y-6 pb-10">
            {savedProducts.map((product) => {
              const cw = product.colorways[0];
              const img = cw?.media[0]?.url;
              const price = cw?.variants[0]?.priceMinor ?? 0;
              return (
                <Pressable
                  key={product.id}
                  onPress={() => router.push(`/product/${product.slug}`)}
                  className="w-[48%]"
                >
                  <View
                    className="w-full aspect-[3/4] border border-brand-border overflow-hidden mb-2 relative"
                    style={{ backgroundColor: cw?.hexCode ?? "#F6F5F3" }}
                  >
                    {img && (
                      <Image source={{ uri: img }} className="w-full h-full" resizeMode="cover" />
                    )}
                    <Pressable
                      onPress={() => toggleSaved(product)}
                      className="absolute top-2 right-2 w-8 h-8 bg-white/90 items-center justify-center"
                    >
                      <Ionicons name="heart" size={16} color={colors.ink} />
                    </Pressable>
                  </View>
                  <Text numberOfLines={1} className="text-xs font-medium text-brand-ink">
                    {product.title}
                  </Text>
                  <Text className="text-xs text-brand-muted mt-0.5">
                    {formatMoney(price, brandConfig.commerce.defaultCurrency)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
