export { brandConfig, THEME_PRESETS } from "./brand.config";
export type { BrandConfig, BrandPalette, CurrencyCode, ThemePresetName } from "./types";

const CURRENCY_META: Record<string, { symbol: string; locale: string }> = {
  NGN: { symbol: "₦", locale: "en-NG" },
  USD: { symbol: "$", locale: "en-US" },
  GBP: { symbol: "£", locale: "en-GB" },
};

/**
 * Formats minor units (kobo / cents / pence) into a clean luxury price string.
 * Example: formatMoney(8500000, "NGN") => "₦85,000"
 */
export function formatMoney(
  amountMinor: number,
  currency: "NGN" | "USD" | "GBP" = "NGN",
  options?: { showDecimals?: boolean }
): string {
  const major = amountMinor / 100;
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.NGN;
  const showDecimals = options?.showDecimals ?? major % 1 !== 0;

  return `${meta.symbol}${major.toLocaleString(meta.locale, {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}
