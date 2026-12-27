"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { cartStore, countItems, UNKNOWN_CART, type CartItem } from "@/lib/cart";

interface ShopValue {
  /** UNKNOWN_CART until the browser has read the saved cart */
  cart: CartItem[];
  cartCount: number;
  /** adds one of a product, by its id */
  addToCart: (id: string) => void;
  /** the basket in the header, where bars fly to */
  cartRef: RefObject<HTMLAnchorElement | null>;
  /** false while the intro still has to play; it plays once, when the visit starts on the home page */
  entered: boolean;
  finishIntro: () => void;
}
const ShopContext = createContext<ShopValue | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const startsAtHome = usePathname() === "/";
  const [entered, setEntered] = useState(!startsAtHome);
  const cart = useSyncExternalStore(cartStore.subscribe, cartStore.get, () => UNKNOWN_CART), cartCount = countItems(cart);
  const cartRef = useRef<HTMLAnchorElement>(null);

  const finishIntro = useCallback(() => setEntered(true), []);

  const value = useMemo(
    () => ({ cart, cartCount, addToCart: cartStore.add, cartRef, entered, finishIntro }),
    [cart, cartCount, entered, finishIntro],
  );
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("useShop must be used inside ShopProvider");
  return value;
}
