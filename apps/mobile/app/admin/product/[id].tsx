import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import type { ProductStatus } from "@saluxury/types";
import { queryKeys, useAdminProduct } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

export default function MobileAdminQuickEditProductScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: product, isLoading } = useAdminProduct(apiClient, id ?? "");

  const [status, setStatus] = useState<ProductStatus>("PUBLISHED");
  const [stockMap, setStockMap] = useState<Record<string, string>>({});
  const [priceMap, setPriceMap] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!product) return;
    setStatus(product.status);
    const sMap: Record<string, string> = {};
    const pMap: Record<string, string> = {};
    for (const cw of product.colorways) {
      for (const v of cw.variants) {
        sMap[v.id] = String(v.stockQty);
        pMap[v.id] = String(v.priceMinor / 100);
      }
    }
    setStockMap(sMap);
    setPriceMap(pMap);
  }, [product]);

  async function handleSave() {
    if (!product) return;
    setSaving(true);
    try {
      await apiClient.updateProduct(product.id, {
        title: product.title,
        slug: product.slug,
        subtitle: product.subtitle ?? null,
        description: product.description,
        fabricType: product.fabricType ?? null,
        fabricAndCare: product.fabricAndCare ?? null,
        fitAndSizing: product.fitAndSizing ?? null,
        badge: product.badge ?? null,
        metaDescription: product.metaDescription ?? null,
        status,
        featured: product.featured,
        categoryId: product.categoryId ?? null,
        colorways: product.colorways.map((cw) => ({
          name: cw.name,
          slug: cw.slug,
          hexCode: cw.hexCode,
          swatchImageUrl: cw.swatchImageUrl ?? null,
          sortOrder: cw.sortOrder,
          media: cw.media.map((m) => ({
            url: m.url,
            altText: m.altText ?? null,
            sortOrder: m.sortOrder,
          })),
          variants: cw.variants.map((v) => ({
            sku: v.sku,
            size: v.size,
            priceMinor: Math.round(Number(priceMap[v.id] ?? v.priceMinor / 100) * 100),
            compareAtMinor: v.compareAtMinor ?? null,
            stockQty: Math.max(0, Math.floor(Number(stockMap[v.id] ?? v.stockQty))),
          })),
        })),
      });

      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.products() });
      router.back();
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-surface" edges={["top", "bottom"]}>
      <View className="h-14 px-4 flex-row items-center justify-between bg-brand-canvas border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-sm tracking-[0.14em] uppercase font-medium text-brand-ink">
          Quick Stock &amp; Price
        </Text>
        <View className="w-10" />
      </View>

      {isLoading || !product ? (
        <View className="p-5">
          <View className="h-48 bg-brand-canvas border border-brand-border" />
        </View>
      ) : (
        <>
          <ScrollView className="flex-1 p-4">
            <View className="bg-brand-canvas border border-brand-border p-5 gap-4 mb-4">
              <Text className="text-lg font-medium text-brand-ink">{product.title}</Text>

              <View className="flex-row gap-2">
                {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setStatus(s)}
                    className={`flex-1 py-2.5 border items-center ${
                      status === s ? "bg-brand-ink border-brand-ink" : "border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-[10px] uppercase tracking-caps ${
                        status === s ? "text-white font-medium" : "text-brand-ink"
                      }`}
                    >
                      {s}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {product.colorways.map((cw) => (
              <View
                key={cw.id}
                className="bg-brand-canvas border border-brand-border p-4 gap-3 mb-4"
              >
                <View className="flex-row items-center gap-2">
                  <View
                    className="w-4 h-4 rounded-full border border-brand-border"
                    style={{ backgroundColor: cw.hexCode }}
                  />
                  <Text className="text-xs font-medium text-brand-ink">{cw.name}</Text>
                </View>

                {cw.variants.map((v) => (
                  <View
                    key={v.id}
                    className="flex-row items-center justify-between gap-3 py-1.5 border-t border-brand-border/60"
                  >
                    <Text className="w-14 text-xs font-medium text-brand-ink">{v.size}</Text>
                    <View className="flex-1">
                      <Text className="text-[10px] text-brand-muted mb-0.5">Price (₦)</Text>
                      <TextInput
                        keyboardType="numeric"
                        value={priceMap[v.id] ?? ""}
                        onChangeText={(val) => setPriceMap((prev) => ({ ...prev, [v.id]: val }))}
                        className="border border-brand-border px-2.5 py-2 text-xs text-brand-ink"
                      />
                    </View>
                    <View className="w-20">
                      <Text className="text-[10px] text-brand-muted mb-0.5">Stock</Text>
                      <TextInput
                        keyboardType="numeric"
                        value={stockMap[v.id] ?? ""}
                        onChangeText={(val) => setStockMap((prev) => ({ ...prev, [v.id]: val }))}
                        className="border border-brand-border px-2.5 py-2 text-xs text-brand-ink"
                      />
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>

          <View className="p-4 border-t border-brand-border bg-brand-canvas">
            <Pressable
              disabled={saving}
              onPress={handleSave}
              className="bg-brand-ink py-4 items-center"
            >
              <Text className="text-xs uppercase tracking-caps text-white font-medium">
                {saving ? "Saving..." : "Save Stock & Status"}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
