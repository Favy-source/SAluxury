import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useCategories, useProducts, useStorefrontConfig } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

export default function MobileHomeScreen() {
  const router = useRouter();
  const { data: storeConfig } = useStorefrontConfig(apiClient);
  const { data: categoriesData } = useCategories(apiClient);
  const { data: newArrivalsData } = useProducts(apiClient, { sort: "newest", limit: 6 });

  const brandName = storeConfig?.brandName ?? brandConfig.name;
  const hero = storeConfig?.sections?.find((s) => s.type === "HERO");
  const categories = categoriesData?.items ?? [];
  const products = newArrivalsData?.items ?? [];

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      {/* Fixed-Height Mobile Header (Matches Mockup (1) Page 1) */}
      <View className="h-14 px-4 flex-row items-center justify-between border-b border-brand-border bg-brand-canvas">
        <Pressable
          onPress={() => router.push("/(tabs)/shop")}
          hitSlop={10}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="menu-outline" size={24} color={colors.ink} />
        </Pressable>
        <Text className="text-base tracking-[0.26em] uppercase font-medium text-brand-ink">
          {brandName}
        </Text>
        <Pressable
          onPress={() => router.push("/search")}
          hitSlop={10}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="search-outline" size={22} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Announcement Strip */}
        <View className="bg-brand-ink py-2.5 px-4">
          <Text
            numberOfLines={1}
            className="text-brand-onInk text-[10px] tracking-caps uppercase text-center"
          >
            {storeConfig?.announcementText ??
              `Free ${brandConfig.contact.city} Delivery Over ${formatMoney(
                brandConfig.commerce.freeShippingThresholdMinor,
                brandConfig.commerce.defaultCurrency
              )}`}
          </Text>
        </View>

        {/* 4:5 Editorial Hero Artwork (Matches Mockup (1) Page 1) */}
        <View className="w-full aspect-[4/5] bg-[#262320] relative justify-end p-6 overflow-hidden">
          {(hero?.mobileImageUrl || hero?.desktopImageUrl) && (
            <Image
              source={{ uri: hero.mobileImageUrl || hero.desktopImageUrl || "" }}
              className="absolute inset-0 w-full h-full"
              resizeMode="cover"
            />
          )}
          <View className="absolute inset-0 bg-black/35" />
          <View className="z-10">
            <Text className="text-white/80 text-[10px] tracking-editorial uppercase mb-2">
              {hero?.eyebrow ?? `${brandConfig.shortName} · ${brandConfig.contact.city.toUpperCase()}`}
            </Text>
            <Text className="text-white text-4xl font-light leading-tight mb-5">
              {hero?.title ?? "Architecture in motion"}
            </Text>
            <Pressable
              onPress={() => router.push("/(tabs)/shop")}
              className="bg-white py-3.5 px-6 self-start"
            >
              <Text className="text-brand-ink text-[11px] tracking-caps uppercase font-medium">
                {hero?.ctaLabel ?? "Shop the Edit"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Horizontal Category Chips */}
        {categories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 18, gap: 10 }}
          >
            {categories.map((cat, idx) => (
              <Pressable
                key={cat.id}
                onPress={() =>
                  router.push({ pathname: "/(tabs)/shop", params: { category: cat.slug } })
                }
                className={`px-5 py-3 border ${
                  idx === 0
                    ? "bg-brand-ink border-brand-ink"
                    : "bg-brand-canvas border-brand-border"
                }`}
              >
                <Text
                  className={`text-xs font-medium ${
                    idx === 0 ? "text-brand-onInk" : "text-brand-ink"
                  }`}
                >
                  {cat.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* New Arrivals Live Grid */}
        <View className="px-4 pt-3 pb-10">
          <View className="flex-row items-end justify-between mb-4">
            <Text className="text-2xl font-light text-brand-ink">New arrivals</Text>
            <Pressable onPress={() => router.push("/(tabs)/shop")}>
              <Text className="text-[11px] tracking-caps uppercase underline text-brand-ink">
                View all
              </Text>
            </Pressable>
          </View>

          {products.length === 0 ? (
            <View className="border border-brand-border bg-brand-surface p-8 items-center">
              <Text className="text-sm font-medium text-brand-ink mb-1">
                Ready for Live Inventory
              </Text>
              <Text className="text-xs text-brand-muted text-center">
                Publish pieces in Web or Mobile Admin Studio and they appear here immediately.
              </Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap justify-between gap-y-6">
              {products.map((product) => {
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
                        <Image
                          source={{ uri: img }}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                      )}
                      {product.badge && (
                        <View className="absolute top-2 left-2 bg-white px-2 py-0.5">
                          <Text className="text-[9px] uppercase tracking-caps font-medium text-brand-ink">
                            {product.badge}
                          </Text>
                        </View>
                      )}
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
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
