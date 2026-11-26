"use client";

import { useSyncExternalStore } from "react";
import * as cartApi from "@/lib/api/cart";
import { errorMessage } from "@/lib/api/client";
import { onSessionChange } from "@/lib/auth/session";
import type { Cart } from "@/types/order";
import { createRemoteStore } from "./remote-store";

export const EMPTY_CART: Cart = {
  items: [],
  savedForLater: [],
  summary: {
    itemCount: 0,
    subtotal: 0,
    shipping: 0,
    discount: 0,
    tax: 0,
    total: 0,
    freeShippingThreshold: 0,
    qualifiesFreeShipping: false,
  },
};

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
    summary: cart.summary,
    promo: cart.promo,
    count: cart.summary.itemCount,
    loading: status === "idle" || status === "loading",
    pending,
    error,
    reload: load,
    /** Replace the cart with one returned by another endpoint (e.g. wishlist → cart). */
    setCart: (next: Cart) => store.set({ cart: next, status: "ready", pending: false }),
    addItem: (bookId: string, quantity = 1) => mutate(() => cartApi.addCartItem(bookId, quantity)),
    updateQuantity: (itemId: string, quantity: number) =>
      quantity < 1
        ? mutate(() => cartApi.removeCartItem(itemId))
        : mutate(() => cartApi.updateCartItem(itemId, quantity)),
    removeItem: (itemId: string) => mutate(() => cartApi.removeCartItem(itemId)),
    clear: () => mutate(cartApi.clearCart),
    applyPromo: (code: string) => mutate(() => cartApi.applyPromo(code)),
    removePromo: () => mutate(cartApi.removePromo),
  };
}
