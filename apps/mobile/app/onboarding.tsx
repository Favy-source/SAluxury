import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig } from "@saluxury/brand-config";

const SLIDES = [
  {
    eyebrow: "WELCOME",
    title: "Made in Lagos,\nfinished by hand",
    subtitle: "Tailoring and textiles in adire, aso-oke and washed linen.",
    caption: "ONBOARDING ARTWORK 4:5 · ATELIER, IKOYI",
    tone: "#3B3734",
  },
  {
    eyebrow: "THE EDIT",
    title: "Architecture\nin motion",
    subtitle: "Sculpted silhouettes engineered for heat, movement and everyday presence.",
    caption: "ONBOARDING ARTWORK 4:5 · EDITORIAL",
    tone: "#2C3340",
  },
  {
    eyebrow: "CONCIERGE",
    title: "Same-day Lagos\ndelivery & styling",
    subtitle: "Direct WhatsApp stylists, Ikoyi boutique pickup, and DHL worldwide.",
    caption: "ONBOARDING ARTWORK 4:5 · CONCIERGE",
    tone: "#262320",
  },
];

export default function MobileOnboardingScreen() {
  const router = useRouter();
  const [slideIdx, setSlideIdx] = useState(0);
  const slide = SLIDES[slideIdx];

  function handleNext() {
    setSlideIdx((prev) => (prev + 1) % SLIDES.length);
  }

  return (
    <SafeAreaView className="flex-1 bg-[#161513] px-5 justify-between pb-6" edges={["top", "bottom"]}>
      {/* Top Bar: SA LUXURY | SKIP (Matches SA Luxury Mockups (3) Page 1) */}
      <View className="h-12 flex-row items-center justify-between">
        <Text className="text-white text-base tracking-[0.26em] uppercase font-medium">
          {brandConfig.name}
        </Text>
        <Pressable onPress={() => router.replace("/(tabs)")} hitSlop={10}>
          <Text className="text-white/80 text-xs tracking-caps uppercase">Skip</Text>
        </Pressable>
      </View>

      {/* 4:5 Editorial Artwork Card + Copy */}
      <View className="flex-1 justify-center gap-5 py-3">
        <View
          className="w-full aspect-[4/5] max-h-[52%] justify-end p-4"
          style={{ backgroundColor: slide.tone }}
        >
          <Text className="text-white/65 text-[9px] tracking-editorial uppercase">
            {slide.caption}
          </Text>
        </View>

        <View className="gap-2">
          <Text className="text-white/65 text-[10px] tracking-editorial uppercase">
            {slide.eyebrow}
          </Text>
          <Text className="text-white text-3xl font-light leading-tight">{slide.title}</Text>
          <Text className="text-white/75 text-xs leading-relaxed">{slide.subtitle}</Text>
        </View>

        {/* Dash Indicator + Circular Next Arrow */}
        <View className="flex-row items-center justify-between pt-1">
          <View className="flex-row items-center gap-2">
            {SLIDES.map((_, idx) => (
              <View
                key={idx}
                className={`h-0.5 ${idx === slideIdx ? "w-7 bg-white" : "w-3 bg-white/35"}`}
              />
            ))}
          </View>
          <Pressable
            onPress={handleNext}
            className="w-11 h-11 rounded-full border border-white/50 items-center justify-center"
          >
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Bottom Auth CTAs */}
      <View className="gap-3">
        <Pressable
          onPress={() => router.push("/auth/register")}
          className="bg-white py-4 items-center"
        >
          <Text className="text-brand-ink text-xs tracking-caps uppercase font-medium">
            Create Account
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/auth/login")}
          className="border border-white/45 py-4 items-center"
        >
          <Text className="text-white text-xs tracking-caps uppercase font-medium">Sign In</Text>
        </Pressable>

        <Pressable onPress={() => router.replace("/(tabs)")} className="pt-1 items-center">
          <Text className="text-white/80 text-xs underline">Browse as a guest</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
