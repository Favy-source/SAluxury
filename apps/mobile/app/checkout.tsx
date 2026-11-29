import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { useShippingZones } from "@saluxury/api-client";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";
import { useMobileStore } from "@/lib/store";

export default function MobileCheckoutScreen() {
  const router = useRouter();
  const { bag, bagSubtotalMinor } = useMobileStore();
  const { data: zonesData } = useShippingZones(apiClient);
  const zones = zonesData?.items ?? [];

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+234 ");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("Lagos");
  const [landmark, setLandmark] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [provider, setProvider] = useState<"paystack" | "stripe">("paystack");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!zoneId && zones.length > 0) setZoneId(zones[0].id);
  }, [zones, zoneId]);

  const activeZone = zones.find((z) => z.id === zoneId);
  const freeThreshold = brandConfig.commerce.freeShippingThresholdMinor;
  const isIntl = activeZone?.regionCode.toUpperCase().includes("INTL") ?? false;
  const shippingFee = !activeZone
    ? 0
    : !isIntl && bagSubtotalMinor >= freeThreshold
      ? 0
      : activeZone.feeMinor;
  const totalMinor = bagSubtotalMinor + shippingFee;

  async function handlePay() {
    if (!email.trim() || !firstName.trim() || !lastName.trim() || !street.trim() || !zoneId) {
      setError("Please fill in your contact info, delivery address, and zone.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.initializeCheckout({
        customerEmail: email.trim(),
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim(),
        customerPhone: phone.trim(),
        whatsappUpdates: true,
        shippingAddress: {
          street: street.trim(),
          city: city.trim(),
          state: city.trim(),
          country: "Nigeria",
          landmark: landmark.trim() || undefined,
        },
        shippingZoneId: zoneId,
        paymentProvider: provider,
        currency: provider === "stripe" ? "USD" : "NGN",
        items: bag.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      });
      await Linking.openURL(res.authorizationUrl);
      const tokenQuery = res.trackingToken ? `?t=${encodeURIComponent(res.trackingToken)}` : "";
      router.replace(`/order/${res.orderNumber}${tokenQuery}` as never);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not initialize payment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top", "bottom"]}>
      <View className="h-14 px-4 flex-row items-center justify-between border-b border-brand-border">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-sm tracking-[0.18em] uppercase font-medium text-brand-ink">
          Secure Checkout
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1 px-5 py-6" keyboardShouldPersistTaps="handled">
        {error && (
          <View className="border border-red-300 bg-red-50 p-3 mb-4">
            <Text className="text-xs text-red-900">{error}</Text>
          </View>
        )}

        <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
          1 · Contact
        </Text>
        <View className="gap-3 mb-6">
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
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            placeholder="WhatsApp number (+234...)"
            placeholderTextColor={colors.muted}
            className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
          />
        </View>

        <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
          2 · Delivery Address
        </Text>
        <View className="gap-3 mb-6">
          <View className="flex-row gap-3">
            <TextInput
              value={firstName}
              onChangeText={setFirstName}
              placeholder="First name"
              placeholderTextColor={colors.muted}
              className="flex-1 border border-brand-border px-3 py-3 text-sm text-brand-ink"
            />
            <TextInput
              value={lastName}
              onChangeText={setLastName}
              placeholder="Last name"
              placeholderTextColor={colors.muted}
              className="flex-1 border border-brand-border px-3 py-3 text-sm text-brand-ink"
            />
          </View>
          <TextInput
            value={street}
            onChangeText={setStreet}
            placeholder="House number and street"
            placeholderTextColor={colors.muted}
            className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
          />
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="Area / City (e.g. Ikoyi, Lagos)"
            placeholderTextColor={colors.muted}
            className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
          />
          <TextInput
            value={landmark}
            onChangeText={setLandmark}
            placeholder="Landmark & estate gate instructions"
            placeholderTextColor={colors.muted}
            className="border border-brand-border px-3.5 py-3 text-sm text-brand-ink"
          />
        </View>

        <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
          3 · Delivery Zone
        </Text>
        <View className="border border-brand-border mb-6">
          {zones.length === 0 ? (
            <Text className="p-4 text-xs text-brand-muted">
              Add delivery zones in Admin Studio first.
            </Text>
          ) : (
            zones.map((z) => {
              const active = zoneId === z.id;
              return (
                <Pressable
                  key={z.id}
                  onPress={() => setZoneId(z.id)}
                  className={`p-4 border-b border-brand-border/70 flex-row justify-between items-center ${
                    active ? "bg-brand-surface" : "bg-brand-canvas"
                  }`}
                >
                  <View className="flex-1 pr-3">
                    <Text className="text-xs font-medium text-brand-ink">{z.name}</Text>
                    <Text className="text-[11px] text-brand-muted mt-0.5">{z.estimatedDays}</Text>
                  </View>
                  <Text className="text-xs font-medium text-brand-ink">
                    {z.feeMinor === 0
                      ? "Free"
                      : formatMoney(z.feeMinor, brandConfig.commerce.defaultCurrency)}
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>

        <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
          4 · Payment Method
        </Text>
        <View className="flex-row gap-3 mb-10">
          {(["paystack", "stripe"] as const).map((p) => (
            <Pressable
              key={p}
              onPress={() => setProvider(p)}
              className={`flex-1 p-4 border ${
                provider === p ? "border-brand-ink bg-brand-surface" : "border-brand-border"
              }`}
            >
              <Text className="text-xs font-medium capitalize text-brand-ink">{p}</Text>
              <Text className="text-[10px] text-brand-muted mt-0.5">
                {p === "paystack" ? "NGN Card / Transfer" : "USD / GBP Card"}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View className="p-4 border-t border-brand-border bg-brand-canvas">
        <Pressable
          disabled={submitting || bag.length === 0}
          onPress={handlePay}
          className="bg-brand-ink py-4 items-center"
        >
          <Text className="text-xs tracking-caps uppercase text-white font-medium">
            {submitting
              ? "Opening secure payment..."
              : `Pay ${formatMoney(totalMinor, brandConfig.commerce.defaultCurrency)} Securely`}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
