"use client";

import { useSyncExternalStore } from "react";
import { errorMessage } from "@/lib/api/client";
import { addToWishlist, fetchWishlist, removeFromWishlist } from "@/lib/api/me";
import { isSignedIn, onSessionChange } from "@/lib/auth/session";
import type { Book } from "@/types/book";
import { createRemoteStore } from "./remote-store";

interface WishlistState {
  books: Book[];
  /** Book ids, updated optimistically before the API answers. */
  ids: string[];
  status: "idle" | "loading" | "ready" | "error";
  error?: string;
}

const INITIAL: WishlistState = { books: [], ids: [], status: "idle" };

function load() {
  if (!isSignedIn()) {
    store.set({ ...INITIAL, status: "ready" });
    return;
  }
  store.set((s) => ({ ...s, status: s.status === "ready" ? "ready" : "loading" }));
  fetchWishlist()
    .then((books) => store.set({ books, ids: books.map((book) => book.id), status: "ready" }))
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
    books: s.books.filter((book) => book.id !== bookId),
    error: undefined,
  }));
  try {
    await removeFromWishlist(bookId);
  } catch (error) {
    store.set((s) => ({ ...s, error: errorMessage(error) }));
    load();
  }
}

/** The signed-in user's wishlist (favorites in the API). Guests have an empty list. */
export function useWishlist() {
  const { books, ids, status, error } = useSyncExternalStore(store.subscribe, store.read, store.getServerSnapshot);

  return {
    books,
    loading: status === "idle" || status === "loading",
    error,
    has: (bookId: string) => ids.includes(bookId),
    toggle: (bookId: string) => (ids.includes(bookId) ? remove(bookId) : add(bookId)),
    remove,
    reload: load,
  };
}
