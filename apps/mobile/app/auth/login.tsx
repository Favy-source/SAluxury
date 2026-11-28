import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";
import { useMobileStore } from "@/lib/store";

export default function MobileLoginScreen() {
  const router = useRouter();
  const { setAdminSession } = useMobileStore();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSignIn() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.login({ email: identifier.trim(), password });
      setAdminSession(res.user, res.token);
      if (res.user.role === "OWNER" || res.user.role === "STAFF") {
        router.replace("/admin");
      } else {
        router.replace("/(tabs)");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid credentials.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top", "bottom"]}>
      <View className="h-12 px-4 flex-row items-center justify-between border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-[11px] tracking-editorial uppercase text-brand-muted">Sign In</Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1 px-5 pt-8" keyboardShouldPersistTaps="handled">
        <Text className="text-3xl font-light text-brand-ink mb-2">Welcome back</Text>
        <Text className="text-xs text-brand-muted mb-6">
          Sign in with your email or WhatsApp number.
        </Text>

        {error && (
          <View className="border border-red-300 bg-red-50 p-3 mb-4">
            <Text className="text-xs text-red-900">{error}</Text>
          </View>
        )}

        <View className="gap-4">
          <View>
            <Text className="text-xs text-brand-ink mb-1.5">Email or WhatsApp number</Text>
            <TextInput
              autoCapitalize="none"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="you@example.com or +234..."
              placeholderTextColor={colors.muted}
              className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
            />
          </View>

          <View>
            <Text className="text-xs text-brand-ink mb-1.5">Password</Text>
            <TextInput
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
            />
          </View>

          <Pressable
            disabled={submitting}
            onPress={handleSignIn}
            className="bg-brand-ink py-4 items-center mt-2"
          >
            <Text className="text-xs tracking-caps uppercase text-white font-medium">
              {submitting ? "Signing in..." : "Sign In"}
            </Text>
          </Pressable>

          <Pressable onPress={() => router.replace("/auth/register")} className="items-center pt-3">
            <Text className="text-xs text-brand-muted">
              New here? <Text className="underline text-brand-ink">Create an account</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
