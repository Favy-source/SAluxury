import { useState } from "react";
import {
  Dimensions,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useProductBySlug } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";
import { useMobileStore } from "@/lib/store";

const SCREEN_WIDTH = Dimensions.get("window").width;

export default function MobileProductDetailScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: product, isLoading } = useProductBySlug(apiClient, slug ?? "");
  const { addToBag, toggleSaved, isSaved } = useMobileStore();

  const [selectedCwIdx, setSelectedCwIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-brand-canvas">
        <View className="w-full aspect-[3/4] bg-brand-surface" />
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView className="flex-1 bg-brand-canvas items-center justify-center px-6">
        <Text className="text-lg font-light text-brand-ink mb-4">Piece not found</Text>
        <Pressable onPress={() => router.back()} className="bg-brand-ink px-6 py-3">
          <Text className="text-xs uppercase tracking-caps text-white">Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const activeCw = product.colorways[selectedCwIdx] ?? product.colorways[0];
  const media = activeCw?.media ?? [];
  const variants = activeCw?.variants ?? [];
  const chosenVariant = variants.find((v) => v.size === selectedSize);
  const displayVariant = chosenVariant ?? variants[0];
  const saved = isSaved(product.id);
  const whatsappClean = brandConfig.contact.whatsappNumber.replace(/[^0-9]/g, "");

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["bottom"]}>
      <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
        {/* Full-Bleed Swipeable 3:4 Carousel (Matches Mockup (1) Page 3) */}
        <View className="relative w-full aspect-[3/4] bg-brand-surface">
          {media.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                setActiveSlide(idx);
              }}
            >
              {media.map((m) => (
                <Image
                  key={m.id}
                  source={{ uri: m.url }}
                  style={{ width: SCREEN_WIDTH }}
                  className="h-full"
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
          ) : (
            <View
              className="w-full h-full justify-end p-5"
              style={{ backgroundColor: activeCw?.hexCode ?? "#2E3A59" }}
            >
              <Text className="text-white/80 text-xs uppercase tracking-caps">
                3:4 · {activeCw?.name}
              </Text>
            </View>
          )}

          {/* Floating Back & Wishlist Circles */}
          <Pressable
            onPress={() => router.back()}
            className="absolute top-12 left-4 w-10 h-10 rounded-full bg-white/90 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
          </Pressable>
          <Pressable
            onPress={() => toggleSaved(product)}
            className="absolute top-12 right-4 w-10 h-10 rounded-full bg-white/90 items-center justify-center"
          >
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={20}
              color={colors.ink}
            />
          </Pressable>

          {/* Dash Pagination Indicator */}
          {media.length > 1 && (
            <View className="absolute bottom-4 inset-x-0 flex-row justify-center gap-1.5">
              {media.map((m, idx) => (
                <View
                  key={m.id}
                  className={`h-0.5 ${idx === activeSlide ? "w-6 bg-white" : "w-3 bg-white/45"}`}
                />
              ))}
            </View>
          )}
        </View>

        {/* Product Info */}
        <View className="px-5 py-6 gap-5">
          <View className="flex-row items-start justify-between gap-4">
            <View className="flex-1">
              {product.subtitle && (
                <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
                  {product.subtitle}
                </Text>
              )}
              <Text className="text-3xl font-light text-brand-ink leading-tight">
                {product.title}
              </Text>
            </View>
            <Text className="text-lg font-medium text-brand-ink">
              {displayVariant
                ? formatMoney(displayVariant.priceMinor, brandConfig.commerce.defaultCurrency)
                : "—"}
            </Text>
          </View>

          {/* Colour Swatches */}
          <View>
            <Text className="text-xs text-brand-muted mb-2.5">
              Colour: <Text className="text-brand-ink font-medium">{activeCw?.name}</Text>
            </Text>
            <View className="flex-row gap-3">
              {product.colorways.map((cw, idx) => (
                <Pressable
                  key={cw.id}
                  onPress={() => {
                    setSelectedCwIdx(idx);
                    setSelectedSize("");
                    setActiveSlide(0);
                  }}
                  className={`w-9 h-9 rounded-full p-1 border ${
                    idx === selectedCwIdx ? "border-brand-ink" : "border-transparent"
                  }`}
                >
                  <View
                    className="w-full h-full rounded-full border border-black/15"
                    style={{ backgroundColor: cw.hexCode }}
                  />
                </Pressable>
              ))}
            </View>
          </View>

          {/* Sizes */}
          <View>
            <View className="flex-row justify-between mb-2.5">
              <Text className="text-xs text-brand-muted">
                Size: <Text className="text-brand-ink font-medium">{selectedSize || "Select"}</Text>
              </Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {variants.map((v) => {
                const active = selectedSize === v.size;
                const out = v.stockQty === 0;
                return (
                  <Pressable
                    key={v.id}
                    disabled={out}
                    onPress={() => setSelectedSize(v.size)}
                    className={`min-w-[54px] py-3 px-3 border items-center ${
                      active && !out
                        ? "bg-brand-ink border-brand-ink"
                        : out
                          ? "border-brand-border opacity-35"
                          : "border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-xs ${
                        active && !out ? "text-white font-medium" : "text-brand-ink"
                      }`}
                    >
                      {v.size}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* WhatsApp Stylist */}
          <Pressable
            onPress={() =>
              Linking.openURL(
                `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
                  `Hello ${brandConfig.name}, I'd love sizing advice on ${product.title} (${activeCw?.name}).`
                )}`
              )
            }
            className="border border-brand-ink py-3.5 items-center flex-row justify-center gap-2"
          >
            <Ionicons name="logo-whatsapp" size={16} color={colors.ink} />
            <Text className="text-[11px] uppercase tracking-caps font-medium text-brand-ink">
              Ask a Stylist on WhatsApp
            </Text>
          </Pressable>

          {/* Editorial Description & Specs */}
          <View className="border-t border-brand-border pt-5 gap-4">
            <View>
              <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1.5">
                The Story
              </Text>
              <Text className="text-xs text-brand-ink/85 leading-relaxed">
                {product.description}
              </Text>
            </View>
            {product.fabricAndCare && (
              <View>
                <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1.5">
                  Fabric &amp; Care
                </Text>
                <Text className="text-xs text-brand-ink/85 leading-relaxed">
                  {product.fabricAndCare}
                </Text>
              </View>
            )}
            {product.fitAndSizing && (
              <View>
                <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1.5">
                  Fit &amp; Sizing
                </Text>
                <Text className="text-xs text-brand-ink/85 leading-relaxed">
                  {product.fitAndSizing}
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Add-to-Bag Bar (Matches Mockup (1) Page 3) */}
      <View className="px-4 py-3 border-t border-brand-border bg-brand-canvas">
        <Pressable
          disabled={!chosenVariant || chosenVariant.stockQty === 0}
          onPress={() => {
            if (!chosenVariant || !activeCw) return;
            addToBag({
              variantId: chosenVariant.id,
              productId: product.id,
              productSlug: product.slug,
              productTitle: product.title,
              colorwayName: activeCw.name,
              colorwayHex: activeCw.hexCode,
              size: chosenVariant.size,
              imageUrl: media[0]?.url ?? null,
              unitPriceMinor: chosenVariant.priceMinor,
            });
            router.push("/(tabs)/bag");
          }}
          className={`py-4 items-center ${
            chosenVariant && chosenVariant.stockQty > 0 ? "bg-brand-ink" : "bg-brand-ink/85"
          }`}
        >
          <Text className="text-xs tracking-caps uppercase text-white font-medium">
            {chosenVariant ? `Add to Bag — Size ${chosenVariant.size}` : "Select a Size"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
