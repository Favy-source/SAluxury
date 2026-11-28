import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

const DEFAULT_SIZES = ["S", "M", "L", "XL"];

export default function MobileAdminNewProductScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fabricType, setFabricType] = useState("");
  const [colorName, setColorName] = useState("Obsidian");
  const [hexCode, setHexCode] = useState("#141414");
  const [priceNaira, setPriceNaira] = useState("150000");
  const [stockPerSize, setStockPerSize] = useState("5");
  const [publishNow, setPublishNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!title.trim() || !description.trim()) {
      setError("Title and description are required.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const code = title.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "ITEM";
      const col = colorName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "CLR";
      const priceMinor = Math.round(Number(priceNaira || 0) * 100);
      const stockQty = Math.max(0, Math.floor(Number(stockPerSize || 0)));

      await apiClient.createProduct({
        title: title.trim(),
        description: description.trim(),
        fabricType: fabricType.trim() || null,
        status: publishNow ? "PUBLISHED" : "DRAFT",
        featured: publishNow,
        colorways: [
          {
            name: colorName.trim() || "Obsidian",
            hexCode: /^#[0-9A-Fa-f]{6}$/.test(hexCode) ? hexCode : "#141414",
            sortOrder: 0,
            media: [],
            variants: DEFAULT_SIZES.map((sz) => ({
              sku: `SAL-${code}-${col}-${sz}-${Date.now().toString(36).slice(-2).toUpperCase()}`,
              size: sz,
              priceMinor,
              stockQty,
            })),
          },
        ],
      });

      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.products() });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-surface" edges={["top"]}>
      <View className="h-14 px-4 flex-row items-center justify-between bg-brand-canvas border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-sm tracking-[0.16em] uppercase font-medium text-brand-ink">
          New Product
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1 p-4">
        <View className="bg-brand-canvas border border-brand-border p-5 gap-4 mb-8">
          {error && (
            <View className="border border-red-300 bg-red-50 p-3">
              <Text className="text-xs text-red-900">{error}</Text>
            </View>
          )}

          <View>
            <Text className="text-xs text-brand-muted mb-1">Product Title *</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Adire Tailored Blazer"
              placeholderTextColor={colors.muted}
              className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
            />
          </View>

          <View>
            <Text className="text-xs text-brand-muted mb-1">Description *</Text>
            <TextInput
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
              placeholder="Fabric, silhouette, and finish..."
              placeholderTextColor={colors.muted}
              className="border border-brand-border px-3 py-3 text-sm text-brand-ink min-h-[96px]"
              textAlignVertical="top"
            />
          </View>

          <View>
            <Text className="text-xs text-brand-muted mb-1">Fabric Type</Text>
            <TextInput
              value={fabricType}
              onChangeText={setFabricType}
              placeholder="e.g. Adire cotton, Aso-oke, Washed linen"
              placeholderTextColor={colors.muted}
              className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
            />
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs text-brand-muted mb-1">Colour Name</Text>
              <TextInput
                value={colorName}
                onChangeText={setColorName}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>
            <View className="w-28">
              <Text className="text-xs text-brand-muted mb-1">Hex</Text>
              <TextInput
                value={hexCode}
                onChangeText={setHexCode}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs text-brand-muted mb-1">Price (₦)</Text>
              <TextInput
                keyboardType="numeric"
                value={priceNaira}
                onChangeText={setPriceNaira}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>
            <View className="flex-1">
              <Text className="text-xs text-brand-muted mb-1">Stock per Size (S–XL)</Text>
              <TextInput
                keyboardType="numeric"
                value={stockPerSize}
                onChangeText={setStockPerSize}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>
          </View>

          <Pressable
            onPress={() => setPublishNow((v) => !v)}
            className="flex-row items-center justify-between py-2"
          >
            <Text className="text-xs text-brand-ink">Publish live immediately (Web &amp; Mobile)</Text>
            <View className={`px-3 py-1 ${publishNow ? "bg-brand-ink" : "bg-brand-border"}`}>
              <Text className={`text-[10px] uppercase ${publishNow ? "text-white" : "text-brand-ink"}`}>
                {publishNow ? "Published" : "Draft"}
              </Text>
            </View>
          </Pressable>

          <Pressable
            disabled={saving}
            onPress={handleSave}
            className="bg-brand-ink py-4 items-center mt-2"
          >
            <Text className="text-xs uppercase tracking-caps text-white font-medium">
              {saving ? "Saving..." : "Save Piece to Live Catalog"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
