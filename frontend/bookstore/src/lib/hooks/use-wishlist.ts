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
  /** Favorite counts of the books toggled during this visit, newer than the cached catalogue's. */
  counts: Record<string, number>;
  status: "idle" | "loading" | "ready" | "error";
  error?: string;
}

const INITIAL: WishlistState = { books: [], ids: [], counts: {}, status: "idle" };

function load() {
  if (!isSignedIn()) {
    store.set({ ...INITIAL, status: "ready" });
    return;
  }
  store.set((s) => ({ ...s, status: s.status === "ready" ? "ready" : "loading" }));
  fetchWishlist()
    .then((books) =>
      store.set(({ counts }) => ({ books, ids: books.map((book) => book.id), counts, status: "ready" })),
    )
    .catch((error) => store.set((s) => ({ ...s, status: "error", error: errorMessage(error) })));
}

const store = createRemoteStore<WishlistState>(INITIAL, () => {
  load();
  onSessionChange(load);
});

function setCount(bookId: string, count: number) {
  store.set((s) => ({ ...s, counts: { ...s.counts, [bookId]: count } }));
}

/** `shownCount` is the number on screen when clicked, so it can change before the API answers. */
async function add(bookId: string, shownCount?: number) {
  store.set((s) => ({ ...s, ids: [...s.ids, bookId], error: undefined }));
  if (shownCount !== undefined) setCount(bookId, shownCount + 1);
  try {
    setCount(bookId, (await addToWishlist(bookId)).favoriteCount);
  } catch (error) {
    if (shownCount !== undefined) setCount(bookId, shownCount);
    store.set((s) => ({ ...s, error: errorMessage(error) }));
  }
  load();
}

async function remove(bookId: string, shownCount?: number) {
  store.set((s) => ({
    ...s,
    ids: s.ids.filter((id) => id !== bookId),
    books: s.books.filter((book) => book.id !== bookId),
    error: undefined,
  }));
  if (shownCount !== undefined) setCount(bookId, Math.max(shownCount - 1, 0));
  try {
    setCount(bookId, (await removeFromWishlist(bookId)).favoriteCount);
  } catch (error) {
    if (shownCount !== undefined) setCount(bookId, shownCount);
    store.set((s) => ({ ...s, error: errorMessage(error) }));
    load();
  }
}

/** The signed-in user's wishlist (favorites in the API). Guests have an empty list. */
export function useWishlist() {
  const { books, ids, counts, status, error } = useSyncExternalStore(
    store.subscribe,
    store.read,
    store.getServerSnapshot,
  );

  return {
    books,
    loading: status === "idle" || status === "loading",
    error,
    has: (bookId: string) => ids.includes(bookId),
    /** The freshest favorite count known: after a click, then from the user's list, then `cached`. */
    count: (bookId: string, cached?: number) =>
      counts[bookId] ?? books.find((book) => book.id === bookId)?.favoriteCount ?? cached,
    toggle: (bookId: string, shownCount?: number) =>
      ids.includes(bookId) ? remove(bookId, shownCount) : add(bookId, shownCount),
    remove,
    reload: load,
  };
}
