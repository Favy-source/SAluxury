import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { AuthUser, Product } from "@saluxury/types";
import { setMobileAuthToken } from "./api";

export interface MobileBagItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  colorwayName: string;
  colorwayHex: string;
  size: string;
  imageUrl: string | null;
  unitPriceMinor: number;
  quantity: number;
}

interface MobileStoreContextValue {
  bag: MobileBagItem[];
  savedProducts: Product[];
  bagCount: number;
  bagSubtotalMinor: number;
  addToBag: (item: Omit<MobileBagItem, "quantity">) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeFromBag: (variantId: string) => void;
  toggleSaved: (product: Product) => void;
  isSaved: (productId: string) => boolean;
  adminUser: AuthUser | null;
  setAdminSession: (user: AuthUser | null, token: string | null) => void;
}

const MobileStoreContext = createContext<MobileStoreContextValue | null>(null);

export function MobileStoreProvider({ children }: { children: ReactNode }) {
  const [bag, setBag] = useState<MobileBagItem[]>([]);
  const [savedProducts, setSavedProducts] = useState<Product[]>([]);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);

  const addToBag = useCallback((item: Omit<MobileBagItem, "quantity">) => {
    setBag((prev) => {
      const existing = prev.find((i) => i.variantId === item.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === item.variantId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  }, []);

  const updateQty = useCallback((variantId: string, qty: number) => {
    setBag((prev) =>
      qty <= 0
        ? prev.filter((i) => i.variantId !== variantId)
        : prev.map((i) => (i.variantId === variantId ? { ...i, quantity: qty } : i))
    );
  }, []);

  const removeFromBag = useCallback((variantId: string) => {
    setBag((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const toggleSaved = useCallback((product: Product) => {
    setSavedProducts((prev) =>
      prev.some((p) => p.id === product.id)
        ? prev.filter((p) => p.id !== product.id)
        : [product, ...prev]
    );
  }, []);

  const isSaved = useCallback(
    (productId: string) => savedProducts.some((p) => p.id === productId),
    [savedProducts]
  );

  const setAdminSession = useCallback((user: AuthUser | null, token: string | null) => {
    setMobileAuthToken(token);
    setAdminUser(user);
  }, []);

  const bagCount = useMemo(() => bag.reduce((s, i) => s + i.quantity, 0), [bag]);
  const bagSubtotalMinor = useMemo(
    () => bag.reduce((s, i) => s + i.unitPriceMinor * i.quantity, 0),
    [bag]
  );

  return (
    <MobileStoreContext.Provider
      value={{
        bag,
        savedProducts,
        bagCount,
        bagSubtotalMinor,
        addToBag,
        updateQty,
        removeFromBag,
        toggleSaved,
        isSaved,
        adminUser,
        setAdminSession,
      }}
    >
      {children}
    </MobileStoreContext.Provider>
  );
}

export function useMobileStore() {
  const ctx = useContext(MobileStoreContext);
  if (!ctx) throw new Error("useMobileStore must be used inside MobileStoreProvider");
  return ctx;
}
