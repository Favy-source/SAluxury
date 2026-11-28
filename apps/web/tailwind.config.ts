import type { Config } from "tailwindcss";
import preset from "@saluxury/ui-tokens/tailwind-preset";

const config: Config = {
  presets: [preset],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
