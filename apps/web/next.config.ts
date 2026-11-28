import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@saluxury/brand-config",
    "@saluxury/ui-tokens",
    "@saluxury/types",
    "@saluxury/api-client",
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
