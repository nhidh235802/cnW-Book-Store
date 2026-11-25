"use client";

import Link from "next/link";
import { useState } from "react";
import { BookCover } from "@/components/common/book-cover";
import { Button, ButtonLink } from "@/components/common/button";
import { errorMessage } from "@/lib/api/client";
import { moveWishlistItemToCart, type WishlistEntry } from "@/lib/api/me";
import { useCart } from "@/lib/hooks/use-cart";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { formatPrice } from "@/lib/utils/format-price";

function WishlistItem({ entry, onRemove }: { entry: WishlistEntry; onRemove: () => void }) {
  const { book } = entry;
  const cart = useCart();
  const wishlist = useWishlist();
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState<string>();
  const soldOut = book.stockStatus === "out_of_stock";

  async function handleMoveToCart() {
    setMoving(true);
    setError(undefined);
    try {
      cart.setCart(await moveWishlistItemToCart(book.id));
      wishlist.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setMoving(false);
    }
  }

  return (
    <li className="flex gap-4 rounded-sm border border-line bg-surface p-4">
      <Link href={`/books/${book.slug}`} className="w-20 shrink-0">
        <BookCover title={book.title} authorName={book.authorName} cover={book.cover} image={book.coverUrl} />
      </Link>
      <div className="flex flex-1 flex-col">
        <Link href={`/books/${book.slug}`} className="font-serif text-lg leading-tight hover:underline">
          {book.title}
        </Link>
        <p className="mt-0.5 text-xs text-muted">{book.authorName}</p>
        <p className="mt-2 text-sm font-semibold">{formatPrice(book.price)}</p>
        {entry.note && <p className="mt-1 text-xs text-muted italic">“{entry.note}”</p>}
        <div className="mt-auto flex items-center gap-3 pt-3">
          <Button size="sm" onClick={handleMoveToCart} disabled={soldOut || moving}>
            {soldOut ? "Sold out" : moving ? "Moving…" : "Move to cart"}
          </Button>
          <button type="button" onClick={onRemove} className="text-xs text-muted hover:text-foreground">
            Remove
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-[#9a3a2a]">{error}</p>}
      </div>
    </li>
  );
}

/** The signed-in user's wishlist, loaded from GET /me/wishlist. */
export function WishlistList() {
  const wishlist = useWishlist();

  if (wishlist.loading) {
    return <p className="text-sm text-muted">Loading your wishlist…</p>;
  }

  if (wishlist.entries.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-line bg-surface px-6 py-14 text-center">
        <p className="font-serif text-xl">No saved books yet</p>
        <p className="mt-2 text-sm text-muted">Tap the heart on any book to keep it here for later.</p>
        {wishlist.error && <p className="mt-2 text-xs text-[#9a3a2a]">{wishlist.error}</p>}
        <ButtonLink href="/books" size="sm" className="mt-5">
          Browse the catalogue
        </ButtonLink>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {wishlist.entries.map((entry) => (
        <WishlistItem key={entry.book.id} entry={entry} onRemove={() => wishlist.remove(entry.book.id)} />
      ))}
    </ul>
  );
}
