"use client";

import { useSyncExternalStore } from "react";
import { createLocalStore } from "./local-store";

const EMPTY: string[] = [];
const store = createLocalStore<string[]>("cnw-wishlist", EMPTY);

/** Wishlist of book ids, persisted in localStorage. */
export function useWishlist() {
  const ids = useSyncExternalStore(store.subscribe, store.read, store.getServerSnapshot);

  function toggle(bookId: string) {
    store.write(ids.includes(bookId) ? ids.filter((id) => id !== bookId) : [...ids, bookId]);
  }

  function remove(bookId: string) {
    store.write(ids.filter((id) => id !== bookId));
  }

  return { ids, has: (bookId: string) => ids.includes(bookId), toggle, remove };
}
