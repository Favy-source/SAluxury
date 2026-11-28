import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SavedScreen() {
  return (
    <SafeAreaView className="flex-1 bg-brand-canvas px-5 pt-6" edges={["top"]}>
      <Text className="text-3xl font-light text-brand-ink mb-2">Saved</Text>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="text-base font-medium text-brand-ink mb-2">Your Wishlist is Empty</Text>
        <Text className="text-xs text-brand-muted text-center leading-relaxed">
          Tap the heart on any piece to curate your personal wardrobe across Web and Mobile.
        </Text>
      </View>
    </SafeAreaView>
  );
}
