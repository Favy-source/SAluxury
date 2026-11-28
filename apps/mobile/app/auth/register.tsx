import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@saluxury/ui-tokens";
import { apiClient } from "@/lib/api";
import { useMobileStore } from "@/lib/store";

export default function MobileRegisterScreen() {
  const router = useRouter();
  const { setAdminSession } = useMobileStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preferredDepts, setPreferredDepts] = useState<string[]>(["Women"]);
  const [preferredSize, setPreferredSize] = useState("M");
  const [cityArea, setCityArea] = useState("Lagos — Island");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleDept(dept: string) {
    setPreferredDepts((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  }

  async function handleStep1Continue() {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || password.length < 8) {
      setError("Please fill in your name, valid email, and a password of at least 8 characters.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const fullPhone = phoneLocal.trim() ? `+234${phoneLocal.replace(/\s+/g, "")}` : undefined;
      const res = await apiClient.registerCustomer({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: fullPhone,
        password,
      });
      setAdminSession(res.user, res.token);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas" edges={["top", "bottom"]}>
      {/* Step Header + Progress Hairline (Matches SA Luxury Mockups (3) Page 2) */}
      <View className="h-12 px-4 flex-row items-center justify-between">
        <Pressable
          onPress={() => (step === 1 ? router.back() : setStep((s) => (s - 1) as 1 | 2))}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text className="text-[11px] tracking-editorial uppercase text-brand-muted">
          Step {step} of 3
        </Text>
        <View className="w-10" />
      </View>
      <View className="h-0.5 bg-brand-border w-full">
        <View className="h-full bg-brand-ink" style={{ width: `${(step / 3) * 100}%` }} />
      </View>

      <ScrollView className="flex-1 px-5 pt-6" keyboardShouldPersistTaps="handled">
        {step === 1 && (
          <View className="gap-4 pb-8">
            <View>
              <Text className="text-3xl font-light text-brand-ink mb-1">Create your account</Text>
              <Text className="text-xs text-brand-muted">
                Track orders, save pieces and get restock alerts.
              </Text>
            </View>

            {error && (
              <View className="border border-red-300 bg-red-50 p-3">
                <Text className="text-xs text-red-900">{error}</Text>
              </View>
            )}

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-xs text-brand-ink mb-1.5">First name</Text>
                <TextInput
                  value={firstName}
                  onChangeText={setFirstName}
                  className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
                />
              </View>
              <View className="flex-1">
                <Text className="text-xs text-brand-ink mb-1.5">Last name</Text>
                <TextInput
                  value={lastName}
                  onChangeText={setLastName}
                  className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
                />
              </View>
            </View>

            <View>
              <Text className="text-xs text-brand-ink mb-1.5">WhatsApp number</Text>
              <View className="flex-row gap-2">
                <View className="border border-brand-border px-3.5 justify-center bg-brand-surface">
                  <Text className="text-xs text-brand-ink">NG +234</Text>
                </View>
                <TextInput
                  keyboardType="phone-pad"
                  value={phoneLocal}
                  onChangeText={setPhoneLocal}
                  placeholder="801 234 5678"
                  placeholderTextColor={colors.muted}
                  className="flex-1 border border-brand-border px-3 py-3 text-sm text-brand-ink"
                />
              </View>
            </View>

            <View>
              <Text className="text-xs text-brand-ink mb-1.5">Email</Text>
              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>

            <View>
              <Text className="text-xs text-brand-ink mb-1.5">Password</Text>
              <TextInput
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                placeholder="At least 8 characters"
                placeholderTextColor={colors.muted}
                className="border border-brand-border px-3 py-3 text-sm text-brand-ink"
              />
            </View>

            <Text className="text-[11px] text-brand-muted pt-1">
              By continuing you agree to the Terms and Privacy Policy.
            </Text>
          </View>
        )}

        {step === 2 && (
          <View className="gap-6 pb-8">
            <View>
              <Text className="text-3xl font-light text-brand-ink mb-1">Your wardrobe</Text>
              <Text className="text-xs text-brand-muted">
                Personalise your new arrivals feed and restock notifications.
              </Text>
            </View>

            <View>
              <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
                Shop Departments
              </Text>
              <View className="flex-row flex-wrap gap-2.5">
                {["Women", "Men", "Accessories", "Occasion"].map((d) => {
                  const active = preferredDepts.includes(d);
                  return (
                    <Pressable
                      key={d}
                      onPress={() => toggleDept(d)}
                      className={`px-5 py-3 border ${
                        active ? "bg-brand-ink border-brand-ink" : "border-brand-border"
                      }`}
                    >
                      <Text className={`text-xs ${active ? "text-white font-medium" : "text-brand-ink"}`}>
                        {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View>
              <Text className="text-[10px] tracking-editorial uppercase text-brand-muted mb-3">
                Usual Size
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {["XS", "S", "M", "L", "XL", "XXL"].map((sz) => (
                  <Pressable
                    key={sz}
                    onPress={() => setPreferredSize(sz)}
                    className={`min-w-[52px] py-3 border items-center ${
                      preferredSize === sz ? "bg-brand-ink border-brand-ink" : "border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-xs ${
                        preferredSize === sz ? "text-white font-medium" : "text-brand-ink"
                      }`}
                    >
                      {sz}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}

        {step === 3 && (
          <View className="gap-6 pb-8">
            <View>
              <Text className="text-3xl font-light text-brand-ink mb-1">Delivery preferences</Text>
              <Text className="text-xs text-brand-muted">
                Choose your usual area for faster express delivery estimates.
              </Text>
            </View>

            <View className="gap-2.5">
              {[
                "Lagos — Island (Ikoyi, VI, Lekki)",
                "Lagos — Mainland",
                "Abuja & Nationwide Nigeria",
                "International (UK / US / Europe)",
              ].map((area) => {
                const active = cityArea === area;
                return (
                  <Pressable
                    key={area}
                    onPress={() => setCityArea(area)}
                    className={`p-4 border flex-row items-center justify-between ${
                      active ? "border-brand-ink bg-brand-surface" : "border-brand-border"
                    }`}
                  >
                    <Text className="text-xs font-medium text-brand-ink">{area}</Text>
                    {active && <Ionicons name="checkmark" size={16} color={colors.ink} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      <View className="px-5 pb-4 pt-3 border-t border-brand-border gap-3">
        <Pressable
          disabled={submitting}
          onPress={() => {
            if (step === 1) {
              void handleStep1Continue();
            } else if (step === 2) {
              setStep(3);
            } else {
              router.replace("/(tabs)");
            }
          }}
          className="bg-brand-ink py-4 items-center"
        >
          <Text className="text-xs tracking-caps uppercase text-white font-medium">
            {submitting ? "Creating..." : step === 3 ? "Start Shopping" : "Continue"}
          </Text>
        </Pressable>

        {step === 1 && (
          <Pressable onPress={() => router.replace("/auth/login")} className="items-center py-1">
            <Text className="text-xs text-brand-muted">
              Already have an account? <Text className="underline text-brand-ink">Sign in</Text>
            </Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}
