import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { brandConfig } from "@saluxury/brand-config";
import { useCategories, useProducts } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";

export default function ShopScreen() {
  const { data: categoriesData } = useCategories(apiClient);
  const { data: productsData } = useProducts(apiClient);

  const categories = categoriesData?.items?.length
    ? categoriesData.items
    : brandConfig.defaultNavigation.map((c) => ({ id: c.slug, slug: c.slug, name: c.label }));

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      <ScrollView className="px-5 py-6">
        <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
          {brandConfig.shortName}
        </Text>
        <Text className="text-3xl font-light text-brand-ink mb-6">Shop Departments</Text>

        <View className="gap-3 mb-8">
          {categories.map((cat) => (
            <View
              key={cat.id}
              className="bg-brand-surface border border-brand-border px-5 py-6"
            >
              <Text className="text-lg font-medium text-brand-ink">{cat.name}</Text>
              <Text className="text-xs text-brand-muted mt-1">
                Live products synced from Merchant Admin Studio
              </Text>
            </View>
          ))}
        </View>

        <Text className="text-xs text-brand-muted text-center">
          {productsData?.total ?? 0} published products currently in catalog
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
