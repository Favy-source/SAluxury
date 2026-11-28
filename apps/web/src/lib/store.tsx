"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CurrencyCode } from "@saluxury/brand-config";
import { formatMoney } from "@saluxury/brand-config";
import { useStorefrontConfig } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";

export interface BagLineItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  colorwayName: string;
  colorwayHex: string;
  size: string;
  imageUrl: string | null;
  unitPriceMinorNgn: number;
  quantity: number;
}

interface StorefrontState {
  bag: BagLineItem[];
  wishlistIds: string[];
  currency: CurrencyCode;
  bagOpen: boolean;
  searchOpen: boolean;
  setBagOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setCurrency: (currency: CurrencyCode) => void;
  addToBag: (item: Omit<BagLineItem, "quantity">, qty?: number) => void;
  updateQty: (variantId: string, quantity: number) => void;
  removeFromBag: (variantId: string) => void;
  clearBag: () => void;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  formatPrice: (amountMinorNgn: number) => string;
  bagCount: number;
  bagSubtotalMinorNgn: number;
}

const BAG_KEY = "saluxury_bag_v1";
const WISHLIST_KEY = "saluxury_wishlist_v1";
const CURRENCY_KEY = "saluxury_currency_v1";

const StorefrontContext = createContext<StorefrontState | null>(null);

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const { data: config } = useStorefrontConfig(apiClient);
  const [bag, setBag] = useState<BagLineItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [currency, setCurrencyState] = useState<CurrencyCode>("NGN");
  const [bagOpen, setBagOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const savedBag = window.localStorage.getItem(BAG_KEY);
      if (savedBag) setBag(JSON.parse(savedBag) as BagLineItem[]);
      const savedWish = window.localStorage.getItem(WISHLIST_KEY);
      if (savedWish) setWishlistIds(JSON.parse(savedWish) as string[]);
      const savedCurr = window.localStorage.getItem(CURRENCY_KEY) as CurrencyCode | null;
      if (savedCurr === "NGN" || savedCurr === "USD" || savedCurr === "GBP") {
        setCurrencyState(savedCurr);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistBag = useCallback((next: BagLineItem[]) => {
    setBag(next);
    try {
      window.localStorage.setItem(BAG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const addToBag = useCallback(
    (item: Omit<BagLineItem, "quantity">, qty = 1) => {
      setBag((prev) => {
        const existing = prev.find((i) => i.variantId === item.variantId);
        const next = existing
          ? prev.map((i) =>
              i.variantId === item.variantId ? { ...i, quantity: i.quantity + qty } : i
            )
          : [...prev, { ...item, quantity: qty }];
        try {
          window.localStorage.setItem(BAG_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setBagOpen(true);
    },
    []
  );

  const updateQty = useCallback(
    (variantId: string, quantity: number) => {
      const next =
        quantity <= 0
          ? bag.filter((i) => i.variantId !== variantId)
          : bag.map((i) => (i.variantId === variantId ? { ...i, quantity } : i));
      persistBag(next);
    },
    [bag, persistBag]
  );

  const removeFromBag = useCallback(
    (variantId: string) => {
      persistBag(bag.filter((i) => i.variantId !== variantId));
    },
    [bag, persistBag]
  );

  const clearBag = useCallback(() => persistBag([]), [persistBag]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem(CURRENCY_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const formatPrice = useCallback(
    (amountMinorNgn: number) => {
      if (currency === "USD") {
        const rate = config?.usdExchangeRate || 1600;
        return formatMoney(Math.round(amountMinorNgn / rate), "USD");
      }
      if (currency === "GBP") {
        const rate = config?.gbpExchangeRate || 2000;
        return formatMoney(Math.round(amountMinorNgn / rate), "GBP");
      }
      return formatMoney(amountMinorNgn, "NGN");
    },
    [currency, config?.usdExchangeRate, config?.gbpExchangeRate]
  );

  const bagCount = useMemo(() => bag.reduce((sum, i) => sum + i.quantity, 0), [bag]);
  const bagSubtotalMinorNgn = useMemo(
    () => bag.reduce((sum, i) => sum + i.unitPriceMinorNgn * i.quantity, 0),
    [bag]
  );

  return (
    <StorefrontContext.Provider
      value={{
        bag,
        wishlistIds,
        currency,
        bagOpen,
        searchOpen,
        setBagOpen,
        setSearchOpen,
        setCurrency,
        addToBag,
        updateQty,
        removeFromBag,
        clearBag,
        toggleWishlist,
        isWishlisted,
        formatPrice,
        bagCount,
        bagSubtotalMinorNgn,
      }}
    >
      {children}
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) throw new Error("useStorefront must be used inside StorefrontProvider");
  return ctx;
}
