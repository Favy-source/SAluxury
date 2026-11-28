import { brandConfig } from "@saluxury/brand-config";

export const colors = {
  ...brandConfig.theme.palette,
  success: "#1F6F4A",
  warning: "#B45309",
  danger: "#B91C1C",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 48,
  "3xl": 64,
} as const;

export const radii = {
  none: 0,
  xs: 2,
  sm: 4,
  md: 8,
  full: 9999,
} as const;

export const typography = {
  fonts: brandConfig.theme.fonts,
  tracking: {
    editorial: "0.18em",
    caps: "0.12em",
    tight: "-0.02em",
  },
} as const;

export const tokens = {
  colors,
  spacing,
  radii,
  typography,
} as const;
