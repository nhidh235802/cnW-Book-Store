"use client";

import { useSyncExternalStore } from "react";
import * as cartApi from "@/lib/api/cart";
import { errorMessage } from "@/lib/api/client";
import { onSessionChange } from "@/lib/auth/session";
import type { Cart } from "@/types/order";
import { createRemoteStore } from "./remote-store";

const EMPTY_CART: Cart = { items: [], itemCount: 0, selectedSubtotal: 0 };

interface CartState {
  cart: Cart;
  status: "idle" | "loading" | "ready" | "error";
  pending: boolean;
  error?: string;
}

const INITIAL: CartState = { cart: EMPTY_CART, status: "idle", pending: false };

function load() {
  store.set((s) => ({ ...s, status: s.status === "ready" ? "ready" : "loading" }));
  cartApi
    .fetchCart()
    .then((cart) => store.set({ cart, status: "ready", pending: false }))
    .catch((error) => store.set((s) => ({ ...s, status: "error", error: errorMessage(error) })));
}

const store = createRemoteStore<CartState>(INITIAL, () => {
  load();
  // Signing in merges the guest cart server-side, signing out drops the user's cart: reload both ways.
  onSessionChange(load);
});

/** Runs a cart mutation; the API answers with the whole updated cart. Resolves to false on failure. */
async function mutate(request: () => Promise<Cart>) {
  store.set((s) => ({ ...s, pending: true, error: undefined }));
  try {
    const cart = await request();
    store.set({ cart, status: "ready", pending: false });
    return true;
  } catch (error) {
    store.set((s) => ({ ...s, pending: false, error: errorMessage(error) }));
    return false;
  }
}

/** Server-side cart (Cart module of the API), shared by every component on the page. */
export function useCart() {
  const { cart, status, pending, error } = useSyncExternalStore(
    store.subscribe,
    store.read,
    store.getServerSnapshot,
  );

  return {
    items: cart.items,
    selectedSubtotal: cart.selectedSubtotal,
    count: cart.itemCount,
    loading: status === "idle" || status === "loading",
    pending,
    error,
    reload: load,
    addItem: (bookId: string, quantity = 1, selected?: boolean) =>
      mutate(() => cartApi.addCartItem(bookId, quantity, selected)),
    updateQuantity: (itemId: string, quantity: number) =>
      quantity < 1
        ? mutate(() => cartApi.removeCartItem(itemId))
        : mutate(() => cartApi.updateCartItem(itemId, { quantity })),
    setSelected: (itemId: string, selected: boolean) => mutate(() => cartApi.updateCartItem(itemId, { selected })),
    removeItem: (itemId: string) => mutate(() => cartApi.removeCartItem(itemId)),
    clear: () => mutate(cartApi.clearCart),
  };
}
