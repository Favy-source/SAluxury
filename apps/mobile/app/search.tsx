import { useState } from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useProducts } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

export default function MobileSearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const trimmed = query.trim();

  const { data } = useProducts(apiClient, trimmed.length > 1 ? { search: trimmed, limit: 20 } : undefined);
  const results = trimmed.length > 1 ? (data?.items ?? []) : [];

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      <View className="h-14 px-4 flex-row items-center gap-2 border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${brandConfig.name}...`}
          placeholderTextColor={colors.muted}
          className="flex-1 text-sm text-brand-ink py-2"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} className="p-2">
            <Ionicons name="close" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <ScrollView className="flex-1 px-4 pt-4">
        {trimmed.length <= 1 ? (
          <Text className="text-xs text-brand-muted text-center pt-12">
            Type at least 2 characters to search live inventory.
          </Text>
        ) : results.length === 0 ? (
          <Text className="text-xs text-brand-muted text-center pt-12">
            No matching pieces found for &ldquo;{trimmed}&rdquo;.
          </Text>
        ) : (
          <View className="flex-row flex-wrap justify-between gap-y-6 pb-10">
            {results.map((product) => {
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
                    className="w-full aspect-[3/4] border border-brand-border overflow-hidden mb-2"
                    style={{ backgroundColor: cw?.hexCode ?? "#F6F5F3" }}
                  >
                    {img && (
                      <Image source={{ uri: img }} className="w-full h-full" resizeMode="cover" />
                    )}
                  </View>
                  <Text numberOfLines={1} className="text-xs font-medium text-brand-ink">
                    {product.title}
                  </Text>
                  <Text className="text-xs text-brand-muted">
                    {formatMoney(price, brandConfig.commerce.defaultCurrency)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
