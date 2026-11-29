import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useAdminOverview, useAdminProducts } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";
import { useMobileStore } from "@/lib/store";

export default function MobileAdminStudioScreen() {
  const router = useRouter();
  const { adminUser, setAdminSession } = useMobileStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [isSetup, setIsSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: overview, refetch: refetchOverview } = useAdminOverview(
    apiClient,
    Boolean(adminUser)
  );
  const { data: productsData, refetch: refetchProducts } = useAdminProducts(
    apiClient,
    "ALL",
    Boolean(adminUser)
  );

  async function handleAuth() {
    setError(null);
    setSubmitting(true);
    try {
      const res = isSetup
        ? await apiClient.bootstrapOwner({
            setupToken: setupToken.trim(),
            fullName,
            email,
            password,
          })
        : await apiClient.login({ email, password, audience: "admin" });

      if (res.user.role !== "OWNER" && res.user.role !== "STAFF") {
        throw new Error("Admin or staff permissions required.");
      }
      setAdminSession(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-surface" edges={["top"]}>
      {/* Top Bar */}
      <View className="h-14 px-4 flex-row items-center justify-between bg-brand-canvas border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-sm tracking-[0.18em] uppercase font-medium text-brand-ink">
          Admin Studio
        </Text>
        {adminUser ? (
          <Pressable
            onPress={() => setAdminSession(null, null)}
            className="w-10 h-10 items-center justify-center"
          >
            <Ionicons name="log-out-outline" size={20} color={colors.ink} />
          </Pressable>
        ) : (
          <View className="w-10" />
        )}
      </View>

      {!adminUser ? (
        <ScrollView className="flex-1 p-5">
          <View className="bg-brand-canvas border border-brand-border p-6 gap-4 mt-6">
            <Text className="text-2xl font-light text-brand-ink">
              {isSetup ? "Create Owner Account" : "Merchant Sign In"}
            </Text>
            <Text className="text-xs text-brand-muted leading-relaxed">
              Manage {brandConfig.name} products, stock, and orders directly from your phone.
            </Text>

            {error && (
              <View className="border border-red-300 bg-red-50 p-3">
                <Text className="text-xs text-red-900">{error}</Text>
              </View>
            )}

            {isSetup && (
              <>
                <TextInput
                  secureTextEntry
                  autoCapitalize="none"
                  value={setupToken}
                  onChangeText={setSetupToken}
                  placeholder="One-time Setup Token"
                  placeholderTextColor={colors.muted}
                  className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
                />
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Full Name"
                  placeholderTextColor={colors.muted}
                  className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
                />
              </>
            )}

            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={colors.muted}
              className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
            />
            <TextInput
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.muted}
              className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
            />

            <Pressable
              disabled={submitting}
              onPress={handleAuth}
              className="bg-brand-ink py-4 items-center mt-1"
            >
              <Text className="text-xs uppercase tracking-caps text-white font-medium">
                {submitting ? "Please wait..." : isSetup ? "Initialize Owner" : "Sign In"}
              </Text>
            </Pressable>

            <Pressable onPress={() => setIsSetup((v) => !v)} className="pt-2 items-center">
              <Text className="text-xs text-brand-muted underline">
                {isSetup ? "Already have an account? Sign in" : "First time? Create owner account"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false}>
          <View className="flex-row items-center justify-between mb-5">
            <View>
              <Text className="text-xs text-brand-muted">Signed in as {adminUser.fullName}</Text>
              <Text className="text-2xl font-light text-brand-ink">Overview</Text>
            </View>
            <Pressable
              onPress={() => router.push("/admin/new-product")}
              className="bg-brand-ink px-4 py-3 flex-row items-center gap-1.5"
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text className="text-[11px] uppercase tracking-caps text-white font-medium">
                New Piece
              </Text>
            </Pressable>
          </View>

          {/* 2x2 KPI Grid */}
          <View className="flex-row flex-wrap justify-between gap-y-3 mb-5">
            {[
              {
                label: "REVENUE",
                value: formatMoney(
                  overview?.revenueMinor ?? 0,
                  brandConfig.commerce.defaultCurrency
                ),
              },
              { label: "ORDERS", value: String(overview?.ordersCount ?? 0) },
              { label: "PUBLISHED", value: String(overview?.publishedProducts ?? 0) },
              { label: "TO FULFIL", value: String(overview?.toFulfilCount ?? 0) },
            ].map((kpi) => (
              <View
                key={kpi.label}
                className="w-[48.5%] bg-brand-canvas border border-brand-border p-4"
              >
                <Text className="text-[10px] tracking-caps uppercase text-brand-muted mb-1">
                  {kpi.label}
                </Text>
                <Text className="text-xl font-semibold text-brand-ink">{kpi.value}</Text>
              </View>
            ))}
          </View>

          {/* Quick Navigation Actions: Orders + New Piece */}
          <View className="flex-row gap-3 mb-5">
            <Pressable
              onPress={() => router.push("/admin/orders")}
              className="flex-1 bg-brand-canvas border border-brand-border p-4 flex-row items-center justify-between"
            >
              <Text className="text-xs font-medium text-brand-ink">Manage Orders</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.ink} />
            </Pressable>
          </View>

          {/* Live Catalog List */}
          <View className="bg-brand-canvas border border-brand-border mb-6">
            <View className="p-4 border-b border-brand-border flex-row items-center justify-between">
              <Text className="text-sm font-medium text-brand-ink">
                Live Products ({productsData?.total ?? 0})
              </Text>
              <Pressable
                onPress={() => {
                  void refetchOverview();
                  void refetchProducts();
                }}
              >
                <Text className="text-xs text-brand-muted underline">Refresh</Text>
              </Pressable>
            </View>
            {(productsData?.items ?? []).length === 0 ? (
              <Text className="p-5 text-xs text-brand-muted">
                No products uploaded yet. Tap &ldquo;+ New Piece&rdquo; to snap photos and publish
                straight from your phone.
              </Text>
            ) : (
              (productsData?.items ?? []).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => router.push(`/admin/product/${p.id}`)}
                  className="p-4 border-b border-brand-border/60 flex-row items-center justify-between"
                >
                  <View className="flex-1 pr-3">
                    <Text numberOfLines={1} className="text-xs font-medium text-brand-ink">
                      {p.title}
                    </Text>
                    <Text className="text-[11px] text-brand-muted mt-0.5">
                      {p.status} · {p.colorways.length} colorway(s) · Tap to edit stock
                    </Text>
                  </View>
                  <Text className="text-xs font-medium text-brand-ink">
                    {formatMoney(
                      p.colorways[0]?.variants[0]?.priceMinor ?? 0,
                      brandConfig.commerce.defaultCurrency
                    )}
                  </Text>
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
