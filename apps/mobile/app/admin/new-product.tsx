import { useState } from "react";
import { Image, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys, useAdminCategories } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";

const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL"];

export default function MobileAdminNewProductScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: categoriesData } = useAdminCategories(apiClient);
  const categories = categoriesData?.items ?? [];

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [fabricType, setFabricType] = useState("");
  const [badge, setBadge] = useState("NEW");
  const [colorName, setColorName] = useState("Obsidian");
  const [hexCode, setHexCode] = useState("#141414");
  const [priceNaira, setPriceNaira] = useState("150000");
  const [stockPerSize, setStockPerSize] = useState("5");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [publishNow, setPublishNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadAsset(asset: ImagePicker.ImagePickerAsset) {
    setUploadingPhoto(true);
    setError(null);
    try {
      const mimeType = asset.mimeType || "image/jpeg";
      const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
      const fileName = asset.fileName || `photo-${Date.now()}.${ext}`;

      if (Platform.OS === "web") {
        const blobRes = await fetch(asset.uri);
        const blob = await blobRes.blob();
        const file = new File([blob], fileName, { type: mimeType });
        const uploaded = await apiClient.uploadMedia(file);
        setMediaUrls((prev) => [...prev, uploaded.url]);
      } else {
        const uploaded = await apiClient.uploadMedia({
          uri: asset.uri,
          name: fileName,
          type: mimeType,
        });
        setMediaUrls((prev) => [...prev, uploaded.url]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleTakePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Camera permission is needed to take product photos.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      await uploadAsset(result.assets[0]);
    }
  }

  async function handlePickGallery() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Photo library permission is needed to pick product images.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 4,
      quality: 0.85,
    });
    if (!result.canceled) {
      for (const asset of result.assets) {
        await uploadAsset(asset);
      }
    }
  }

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
        categoryId: categoryId || null,
        fabricType: fabricType.trim() || null,
        badge: badge || null,
        status: publishNow ? "PUBLISHED" : "DRAFT",
        featured: publishNow,
        colorways: [
          {
            name: colorName.trim() || "Obsidian",
            hexCode: /^#[0-9A-Fa-f]{6}$/.test(hexCode) ? hexCode : "#141414",
            sortOrder: 0,
            media: mediaUrls.map((url, idx) => ({
              url,
              altText: `${title.trim()} - ${colorName.trim()}`,
              sortOrder: idx,
            })),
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
    <SafeAreaView className="flex-1 bg-brand-surface" edges={["top", "bottom"]}>
      <View className="h-14 px-4 flex-row items-center justify-between bg-brand-canvas border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-sm tracking-[0.16em] uppercase font-medium text-brand-ink">
          New Product
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1 p-4" keyboardShouldPersistTaps="handled">
        <View className="bg-brand-canvas border border-brand-border p-5 gap-4 mb-8">
          {error && (
            <View className="border border-red-300 bg-red-50 p-3">
              <Text className="text-xs text-red-900">{error}</Text>
            </View>
          )}

          {/* Camera & Gallery Photo Uploader */}
          <View className="gap-2.5">
            <Text className="text-[10px] tracking-editorial uppercase text-brand-muted">
              Product Photography (3:4 Portrait)
            </Text>
            <View className="flex-row gap-2.5">
              <Pressable
                disabled={uploadingPhoto}
                onPress={handleTakePhoto}
                className="flex-1 border border-brand-ink py-3 flex-row items-center justify-center gap-2"
              >
                <Ionicons name="camera-outline" size={16} color={colors.ink} />
                <Text className="text-xs font-medium text-brand-ink">
                  {uploadingPhoto ? "Uploading..." : "Take Photo"}
                </Text>
              </Pressable>
              <Pressable
                disabled={uploadingPhoto}
                onPress={handlePickGallery}
                className="flex-1 border border-brand-border py-3 flex-row items-center justify-center gap-2"
              >
                <Ionicons name="images-outline" size={16} color={colors.ink} />
                <Text className="text-xs font-medium text-brand-ink">Gallery</Text>
              </Pressable>
            </View>

            {mediaUrls.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {mediaUrls.map((url, idx) => (
                  <View
                    key={`${url}-${idx}`}
                    className="w-24 aspect-[3/4] border border-brand-border overflow-hidden relative"
                  >
                    <Image source={{ uri: url }} className="w-full h-full" resizeMode="cover" />
                    {idx === 0 && (
                      <View className="absolute bottom-1 left-1 bg-brand-ink px-1.5 py-0.5">
                        <Text className="text-[8px] uppercase text-white">COVER</Text>
                      </View>
                    )}
                    <Pressable
                      onPress={() => setMediaUrls((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 bg-black/75 p-1"
                    >
                      <Ionicons name="close" size={12} color="#FFFFFF" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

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

          {/* Department Selector */}
          {categories.length > 0 && (
            <View>
              <Text className="text-xs text-brand-muted mb-1.5">Department</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(categoryId === cat.id ? "" : cat.id)}
                    className={`px-3.5 py-2 border ${
                      categoryId === cat.id
                        ? "bg-brand-ink border-brand-ink"
                        : "border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-xs ${categoryId === cat.id ? "text-white" : "text-brand-ink"}`}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs text-brand-muted mb-1">Fabric Type</Text>
              <TextInput
                value={fabricType}
                onChangeText={setFabricType}
                placeholder="Adire cotton"
                placeholderTextColor={colors.muted}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>
            <View className="w-28">
              <Text className="text-xs text-brand-muted mb-1">Badge</Text>
              <TextInput
                value={badge}
                onChangeText={setBadge}
                placeholder="NEW"
                placeholderTextColor={colors.muted}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>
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
              <Text className="text-xs text-brand-muted mb-1">Stock per Size (XS–XL)</Text>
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
            disabled={saving || uploadingPhoto}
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
