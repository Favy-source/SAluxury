import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useCategories, useProducts } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

const MOBILE_PRICE_RANGES = [
  { id: "under-75k", label: "Under ₦75k", min: 0, max: 7_500_000 },
  { id: "75k-150k", label: "₦75k–₦150k", min: 7_500_000, max: 15_000_000 },
  { id: "150k-250k", label: "₦150k–₦250k", min: 15_000_000, max: 25_000_000 },
  { id: "over-250k", label: "Over ₦250k", min: 25_000_000, max: undefined },
];

export default function MobileShopScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const [selectedCategory, setSelectedCategory] = useState(params.category ?? "");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedPriceId, setSelectedPriceId] = useState("");
  const [sort, setSort] = useState<"featured" | "newest" | "price_asc" | "price_desc">("featured");
  const [filterOpen, setFilterOpen] = useState(false);

  const activeRange = MOBILE_PRICE_RANGES.find((r) => r.id === selectedPriceId);
  const { data: categoriesData } = useCategories(apiClient);
  const { data: productsData } = useProducts(apiClient, {
    category: selectedCategory || undefined,
    color: selectedColor || undefined,
    size: selectedSize || undefined,
    minPrice: activeRange?.min,
    maxPrice: activeRange?.max,
    sort,
  });

  const categories = categoriesData?.items ?? [];
  const products = productsData?.items ?? [];
  const facets = productsData?.facets ?? { colors: [], sizes: [], fabrics: [] };
  const total = productsData?.total ?? 0;

  const filterCount =
    (selectedColor ? 1 : 0) + (selectedSize ? 1 : 0) + (selectedPriceId ? 1 : 0);

  const activeCatName =
    categories.find((c) => c.slug === selectedCategory)?.name ?? "Shop Collection";

  function cycleSort() {
    const order: Array<typeof sort> = ["featured", "newest", "price_asc", "price_desc"];
    const next = order[(order.indexOf(sort) + 1) % order.length];
    setSort(next);
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      {/* Top Bar (Matches Mockup (1) Page 2) */}
      <View className="h-14 px-4 flex-row items-center justify-between border-b border-brand-border">
        <Pressable
          onPress={() => router.push("/(tabs)")}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-lg font-light text-brand-ink">{activeCatName}</Text>
        <Pressable
          onPress={() => router.push("/search")}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="search-outline" size={21} color={colors.ink} />
        </Pressable>
      </View>

      {/* Split Filter | Sort Bar (Matches Mockup (1) Page 2) */}
      <View className="flex-row border-b border-brand-border h-12">
        <Pressable
          onPress={() => setFilterOpen(true)}
          className="flex-1 flex-row items-center justify-center gap-2 border-r border-brand-border"
        >
          <Ionicons name="options-outline" size={16} color={colors.ink} />
          <Text className="text-[11px] tracking-caps uppercase font-medium text-brand-ink">
            Filter {filterCount > 0 ? `(${filterCount})` : ""}
          </Text>
        </Pressable>
        <Pressable
          onPress={cycleSort}
          className="flex-1 flex-row items-center justify-center gap-1.5"
        >
          <Text className="text-[11px] tracking-caps uppercase font-medium text-brand-ink">
            Sort: {sort.replace("_", " ")}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.ink} />
        </Pressable>
      </View>

      {/* Category Switcher Strip */}
      {categories.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
          className="max-h-14 border-b border-brand-border/60"
        >
          <Pressable
            onPress={() => setSelectedCategory("")}
            className={`px-3.5 py-1.5 border ${
              !selectedCategory ? "bg-brand-ink border-brand-ink" : "border-brand-border"
            }`}
          >
            <Text className={`text-xs ${!selectedCategory ? "text-white" : "text-brand-ink"}`}>
              All
            </Text>
          </Pressable>
          {categories.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => setSelectedCategory(c.slug)}
              className={`px-3.5 py-1.5 border ${
                selectedCategory === c.slug
                  ? "bg-brand-ink border-brand-ink"
                  : "border-brand-border"
              }`}
            >
              <Text
                className={`text-xs ${selectedCategory === c.slug ? "text-white" : "text-brand-ink"}`}
              >
                {c.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* 2-Column 3:4 Product Grid */}
      <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
        <Text className="text-xs text-brand-muted mb-4">
          {total} {total === 1 ? "product" : "products"}
        </Text>

        {products.length === 0 ? (
          <View className="border border-brand-border bg-brand-surface p-10 items-center">
            <Text className="text-sm font-medium text-brand-ink mb-1">No matching pieces</Text>
            <Text className="text-xs text-brand-muted text-center">
              Publish products in Admin Studio or clear your filters to see live inventory.
            </Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-between gap-y-6 pb-10">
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
                      <Image source={{ uri: img }} className="w-full h-full" resizeMode="cover" />
                    )}
                    {product.badge && (
                      <View className="absolute top-2 left-2 bg-white px-2 py-0.5">
                        <Text className="text-[9px] uppercase tracking-caps font-medium">
                          {product.badge}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text numberOfLines={1} className="text-xs font-medium text-brand-ink">
                    {product.title}
                  </Text>
                  <Text className="text-[11px] text-brand-muted mt-0.5">
                    {formatMoney(price, brandConfig.commerce.defaultCurrency)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Native Bottom Sheet Filter Modal (Matches Mockup (1) Page 2) */}
      <Modal
        visible={filterOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterOpen(false)}
      >
        <View className="flex-1 justify-end bg-black/45">
          <View className="bg-brand-canvas max-h-[82%]">
            <View className="px-5 py-4 border-b border-brand-border flex-row items-center justify-between">
              <Text className="text-xs tracking-caps uppercase font-medium text-brand-ink">
                Filter
              </Text>
              <Pressable onPress={() => setFilterOpen(false)} className="p-1">
                <Ionicons name="close" size={22} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView className="p-5">
              {/* COLOUR */}
              {facets.colors.length > 0 && (
                <View className="mb-6">
                  <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
                    Colour
                  </Text>
                  <View className="flex-row flex-wrap gap-3">
                    {facets.colors.map((c) => {
                      const active = selectedColor === c.slug;
                      return (
                        <Pressable
                          key={c.slug}
                          onPress={() => setSelectedColor(active ? "" : c.slug)}
                          className={`w-9 h-9 rounded-full p-1 border ${
                            active ? "border-brand-ink" : "border-transparent"
                          }`}
                        >
                          <View
                            className="w-full h-full rounded-full border border-black/15"
                            style={{ backgroundColor: c.hexCode }}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* SIZE */}
              {facets.sizes.length > 0 && (
                <View className="mb-6">
                  <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
                    Size
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {facets.sizes.map((sz) => {
                      const active = selectedSize === sz;
                      return (
                        <Pressable
                          key={sz}
                          onPress={() => setSelectedSize(active ? "" : sz)}
                          className={`min-w-[52px] py-3 px-3 border items-center ${
                            active ? "bg-brand-ink border-brand-ink" : "border-brand-border"
                          }`}
                        >
                          <Text
                            className={`text-xs ${active ? "text-white font-medium" : "text-brand-ink"}`}
                          >
                            {sz}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* PRICE */}
              <View className="mb-4">
                <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
                  Price
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {MOBILE_PRICE_RANGES.map((r) => {
                    const active = selectedPriceId === r.id;
                    return (
                      <Pressable
                        key={r.id}
                        onPress={() => setSelectedPriceId(active ? "" : r.id)}
                        className={`py-3 px-4 border ${
                          active ? "bg-brand-ink border-brand-ink" : "border-brand-border"
                        }`}
                      >
                        <Text
                          className={`text-xs ${active ? "text-white font-medium" : "text-brand-ink"}`}
                        >
                          {r.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            <View className="p-4 border-t border-brand-border flex-row gap-3">
              <Pressable
                onPress={() => {
                  setSelectedColor("");
                  setSelectedSize("");
                  setSelectedPriceId("");
                }}
                className="flex-1 py-4 border border-brand-border items-center"
              >
                <Text className="text-xs tracking-caps uppercase text-brand-ink">Clear</Text>
              </Pressable>
              <Pressable
                onPress={() => setFilterOpen(false)}
                className="flex-[2] py-4 bg-brand-ink items-center"
              >
                <Text className="text-xs tracking-caps uppercase text-white font-medium">
                  Show {total} Results
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
