"use client";

import { useSyncExternalStore } from "react";
import { errorMessage } from "@/lib/api/client";
import { addToWishlist, fetchWishlist, removeFromWishlist, type WishlistEntry } from "@/lib/api/me";
import { isSignedIn, onSessionChange } from "@/lib/auth/session";
import { createRemoteStore } from "./remote-store";

interface WishlistState {
  entries: WishlistEntry[];
  /** Book ids, updated optimistically before the API answers. */
  ids: string[];
  status: "idle" | "loading" | "ready" | "error";
  error?: string;
}

const INITIAL: WishlistState = { entries: [], ids: [], status: "idle" };

function load() {
  if (!isSignedIn()) {
    store.set({ ...INITIAL, status: "ready" });
    return;
  }
  store.set((s) => ({ ...s, status: s.status === "ready" ? "ready" : "loading" }));
  fetchWishlist()
    .then((entries) => store.set({ entries, ids: entries.map((e) => e.book.id), status: "ready" }))
    .catch((error) => store.set((s) => ({ ...s, status: "error", error: errorMessage(error) })));
}

const store = createRemoteStore<WishlistState>(INITIAL, () => {
  load();
  onSessionChange(load);
});

async function add(bookId: string) {
  store.set((s) => ({ ...s, ids: [...s.ids, bookId], error: undefined }));
  try {
    await addToWishlist(bookId);
  } catch (error) {
    store.set((s) => ({ ...s, error: errorMessage(error) }));
  }
  load();
}

async function remove(bookId: string) {
  store.set((s) => ({
    ...s,
    ids: s.ids.filter((id) => id !== bookId),
    entries: s.entries.filter((e) => e.book.id !== bookId),
    error: undefined,
  }));
  try {
    await removeFromWishlist(bookId);
  } catch (error) {
    store.set((s) => ({ ...s, error: errorMessage(error) }));
    load();
  }
}

/** The signed-in user's wishlist (Wishlist module of the API). Guests have an empty list. */
export function useWishlist() {
  const { entries, ids, status, error } = useSyncExternalStore(store.subscribe, store.read, store.getServerSnapshot);

  return {
    entries,
    loading: status === "idle" || status === "loading",
    error,
    has: (bookId: string) => ids.includes(bookId),
    toggle: (bookId: string) => (ids.includes(bookId) ? remove(bookId) : add(bookId)),
    remove,
    reload: load,
  };
}
