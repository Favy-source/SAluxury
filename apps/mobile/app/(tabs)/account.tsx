import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig } from "@saluxury/brand-config";
import { colors } from "@saluxury/ui-tokens";
import { useMobileStore } from "@/lib/store";

export default function MobileAccountScreen() {
  const router = useRouter();
  const { adminUser } = useMobileStore();
  const whatsappClean = brandConfig.contact.whatsappNumber.replace(/[^0-9]/g, "");

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top"]}>
      <View className="h-14 px-5 justify-center border-b border-brand-border">
        <Text className="text-lg font-light text-brand-ink">Account</Text>
      </View>

      <ScrollView className="flex-1 px-5 py-6">
        {/* Customer Sign In / Onboarding Card */}
        <View className="bg-brand-canvas border border-brand-border p-5 mb-5">
          <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
            Members
          </Text>
          <Text className="text-xl font-light text-brand-ink mb-2">
            {adminUser ? `Signed in as ${adminUser.fullName}` : "The atelier, a little closer"}
          </Text>
          {!adminUser ? (
            <View className="flex-row gap-3 pt-2">
              <Pressable
                onPress={() => router.push("/auth/login")}
                className="flex-1 bg-brand-ink py-3.5 items-center"
              >
                <Text className="text-[11px] uppercase tracking-caps text-white font-medium">
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push("/onboarding")}
                className="flex-1 border border-brand-ink py-3.5 items-center"
              >
                <Text className="text-[11px] uppercase tracking-caps text-brand-ink font-medium">
                  Create Account
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text className="text-xs text-brand-muted">{adminUser.email}</Text>
          )}
        </View>

        {/* Customer Care Card */}
        <View className="bg-brand-surface border border-brand-border p-5 mb-6">
          <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-1">
            {brandConfig.shortName} Concierge
          </Text>
          <Text className="text-xl font-light text-brand-ink mb-2">
            Private styling &amp; orders
          </Text>
          <Text className="text-xs text-brand-muted leading-relaxed mb-4">
            Speak directly with our {brandConfig.contact.city} stylists for sizing advice, bespoke
            fittings, or express delivery updates.
          </Text>
          <Pressable
            onPress={() => Linking.openURL(`https://wa.me/${whatsappClean}`)}
            className="bg-brand-ink py-3.5 px-5 self-start flex-row items-center gap-2"
          >
            <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
            <Text className="text-[11px] uppercase tracking-caps text-white font-medium">
              Chat on WhatsApp
            </Text>
          </Pressable>
        </View>

        {/* Merchant Admin Studio Entry Point (Mobile Admin App) */}
        <View className="border border-brand-ink bg-brand-canvas p-5">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[10px] tracking-editorial uppercase text-brand-muted">
              Staff &amp; Brand Owners
            </Text>
            {adminUser && (
              <View className="bg-brand-ink px-2 py-0.5">
                <Text className="text-[10px] uppercase text-white">Signed In</Text>
              </View>
            )}
          </View>
          <Text className="text-xl font-light text-brand-ink mb-2">Mobile Admin Studio</Text>
          <Text className="text-xs text-brand-muted leading-relaxed mb-5">
            Upload new pieces, update pricing &amp; stock, track low-inventory sizes, and manage
            orders directly from your phone.
          </Text>
          <Pressable
            onPress={() => router.push("/admin")}
            className="border border-brand-ink py-3.5 px-5 flex-row items-center justify-between"
          >
            <Text className="text-xs uppercase tracking-caps font-medium text-brand-ink">
              {adminUser ? "Open Admin Studio" : "Merchant Sign In"}
            </Text>
            <Ionicons name="arrow-forward" size={16} color={colors.ink} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
