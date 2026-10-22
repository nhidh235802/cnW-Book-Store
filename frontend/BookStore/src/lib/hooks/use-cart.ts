"use client";

import { useSyncExternalStore } from "react";
import type { CartItem } from "@/types/order";
import { createLocalStore } from "./local-store";

const EMPTY: CartItem[] = [];
const store = createLocalStore<CartItem[]>("cnw-cart", EMPTY);

export const FREE_SHIPPING_THRESHOLD = 50;
export const SHIPPING_FEE = 5;

export function useCart() {
  const items = useSyncExternalStore(store.subscribe, store.read, store.getServerSnapshot);

  function addItem(item: Omit<CartItem, "quantity">, quantity = 1) {
    const existing = items.find((i) => i.bookId === item.bookId);
    store.write(
      existing
        ? items.map((i) =>
            i.bookId === item.bookId ? { ...i, quantity: i.quantity + quantity } : i,
          )
        : [...items, { ...item, quantity }],
    );
  }

  function removeItem(bookId: string) {
    store.write(items.filter((i) => i.bookId !== bookId));
  }

  function updateQuantity(bookId: string, quantity: number) {
    if (quantity < 1) return removeItem(bookId);
    store.write(items.map((i) => (i.bookId === bookId ? { ...i, quantity } : i)));
  }

  function clear() {
    store.write(EMPTY);
  }

  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;

  return {
    items,
    count,
    subtotal,
    shipping,
    total: subtotal + shipping,
    addItem,
    updateQuantity,
    removeItem,
    clear,
  };
}
