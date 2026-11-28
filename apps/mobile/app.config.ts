import type { ExpoConfig } from "expo/config";
import { brandConfig } from "@saluxury/brand-config";

const config: ExpoConfig = {
  name: brandConfig.name,
  slug: brandConfig.storeSlug,
  version: "0.1.0",
  orientation: "portrait",
  scheme: brandConfig.mobile.scheme,
  userInterfaceStyle: "light",
  splash: {
    backgroundColor: brandConfig.theme.palette.canvas,
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: brandConfig.mobile.iosBundleIdentifier,
  },
  android: {
    package: brandConfig.mobile.androidPackage,
    adaptiveIcon: {
      backgroundColor: brandConfig.theme.palette.canvas,
    },
  },
  web: {
    bundler: "metro",
    output: "single",
  },
  plugins: ["expo-router", "expo-status-bar"],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
