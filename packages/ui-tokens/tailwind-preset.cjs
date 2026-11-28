/**
 * Shared Tailwind v3 / NativeWind v4 design preset for Web, Admin, and Mobile.
 * Uses CSS variables on Web/Admin so Admin Studio theme overrides work at runtime,
 * with crisp Monochrome Luxury fallbacks for NativeWind / SSR.
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: {
          canvas: "var(--brand-canvas, #FFFFFF)",
          surface: "var(--brand-surface, #F6F5F3)",
          border: "var(--brand-border, #E6E3DD)",
          ink: "var(--brand-ink, #111111)",
          muted: "var(--brand-muted, #66625C)",
          accent: "var(--brand-accent, #9E2A2B)",
          onInk: "var(--brand-on-ink, #FFFFFF)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Cormorant Garamond", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Inter", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      letterSpacing: {
        editorial: "0.18em",
        caps: "0.12em",
      },
    },
  },
};
