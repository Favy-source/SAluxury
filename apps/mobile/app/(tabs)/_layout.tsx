import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@saluxury/ui-tokens";
import { useMobileStore } from "@/lib/store";

export default function TabsLayout() {
  const { bagCount } = useMobileStore();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.canvas,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          letterSpacing: 0.8,
          textTransform: "uppercase",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="home-outline"
              size={size - 2}
              color={typeof color === "string" ? color : colors.ink}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: "Shop",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="grid-outline"
              size={size - 2}
              color={typeof color === "string" ? color : colors.ink}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "Saved",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="heart-outline"
              size={size - 2}
              color={typeof color === "string" ? color : colors.ink}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="bag"
        options={{
          title: "Bag",
          tabBarBadge: bagCount > 0 ? bagCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.ink,
            color: colors.onInk,
            fontSize: 10,
          },
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="bag-outline"
              size={size - 2}
              color={typeof color === "string" ? color : colors.ink}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="person-outline"
              size={size - 2}
              color={typeof color === "string" ? color : colors.ink}
            />
          ),
        }}
      />
    </Tabs>
  );
}
