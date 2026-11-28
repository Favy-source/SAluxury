import { ScrollView, Text, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useApiHealth, useCategories, useStorefrontConfig } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";

export default function MobileHomeScreen() {
  const router = useRouter();
  const { data: health } = useApiHealth(apiClient);
  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: categoriesData } = useCategories(apiClient);

  const brandName = storeConfig?.brandName ?? brandConfig.name;
  const hero = storeConfig?.sections?.[0] ?? {
    eyebrow: "NEW SEASON EDITORIAL",
    title: "Architectural Form. Effortless Luxury.",
    subtitle: "Elevated clothing and accessories crafted for movement and presence.",
    ctaLabel: "Explore Collection",
  };

  const categories = categoriesData?.items?.length
    ? categoriesData.items
    : brandConfig.defaultNavigation.map((c) => ({
        id: c.slug,
        slug: c.slug,
        name: c.label,
      }));

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Announcement Strip */}
        <View className="bg-brand-ink py-2 px-4">
          <Text className="text-brand-onInk text-[10px] tracking-caps uppercase text-center">
            Free {brandConfig.contact.city} Express Over{" "}
            {formatMoney(
              brandConfig.commerce.freeShippingThresholdMinor,
              brandConfig.commerce.defaultCurrency
            )}
          </Text>
        </View>

        {/* Wordmark Header */}
        <View className="px-5 py-4 border-b border-brand-border flex-row items-center justify-between">
          <Text className="text-xl tracking-[0.22em] uppercase font-medium text-brand-ink">
            {brandName}
          </Text>
          <View className="px-2.5 py-1 border border-brand-border bg-brand-surface">
            <Text className="text-[10px] uppercase tracking-caps text-brand-muted">
              {health ? "API Live" : "Offline"}
            </Text>
          </View>
        </View>

        {/* Editorial Hero Card */}
        <View className="bg-brand-surface px-6 py-12 border-b border-brand-border">
          {hero.eyebrow ? (
            <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
              {hero.eyebrow}
            </Text>
          ) : null}
          <Text className="text-4xl leading-tight font-light text-brand-ink mb-4">
            {hero.title}
          </Text>
          {hero.subtitle ? (
            <Text className="text-sm leading-relaxed text-brand-muted mb-7">
              {hero.subtitle}
            </Text>
          ) : null}
          <Pressable
            onPress={() => router.push("/(tabs)/shop")}
            className="bg-brand-ink py-4 px-6 self-start"
          >
            <Text className="text-brand-onInk text-xs tracking-caps uppercase font-medium">
              {hero.ctaLabel ?? "Explore Collection"}
            </Text>
          </Pressable>
        </View>

        {/* Department Pills */}
        <View className="px-5 py-8">
          <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
            Departments
          </Text>
          <Text className="text-2xl font-light text-brand-ink mb-5">Curated Categories</Text>

          <View className="gap-3">
            {categories.map((cat) => (
              <Pressable
                key={cat.id}
                onPress={() => router.push("/(tabs)/shop")}
                className="bg-brand-surface border border-brand-border px-5 py-5 flex-row items-center justify-between"
              >
                <Text className="text-base font-medium text-brand-ink">{cat.name}</Text>
                <Text className="text-xs uppercase tracking-caps text-brand-muted">Explore →</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
