import { Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { brandConfig } from "@saluxury/brand-config";

export default function SearchScreen() {
  const [query, setQuery] = useState("");

  return (
    <SafeAreaView className="flex-1 bg-brand-canvas px-5 pt-6" edges={["top"]}>
      <Text className="text-3xl font-light text-brand-ink mb-5">Search</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={`Search ${brandConfig.name} apparel & accessories...`}
        placeholderTextColor="#66625C"
        className="border border-brand-border bg-brand-surface px-4 py-3.5 text-sm text-brand-ink"
      />
      <View className="flex-1 items-center justify-center px-6">
        <Text className="text-xs uppercase tracking-caps text-brand-muted text-center">
          Instant catalog search activates as soon as products are published in Admin Studio.
        </Text>
      </View>
    </SafeAreaView>
  );
}
