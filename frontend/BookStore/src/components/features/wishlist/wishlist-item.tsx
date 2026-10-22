"use client";

import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { ButtonLink } from "@/components/common/button";
import { AddToCartButton } from "@/components/features/book/add-to-cart-button";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { formatPrice } from "@/lib/utils/format-price";
import type { Book } from "@/types/book";

export function WishlistItem({ book, onRemove }: { book: Book; onRemove: () => void }) {
  return (
    <li className="flex gap-4 rounded-sm border border-line bg-surface p-4">
      <Link href={`/books/${book.slug}`} className="w-20 shrink-0">
        <BookCover title={book.title} authorName={book.authorName} cover={book.cover} />
      </Link>
      <div className="flex flex-1 flex-col">
        <Link href={`/books/${book.slug}`} className="font-serif text-lg leading-tight hover:underline">
          {book.title}
        </Link>
        <p className="mt-0.5 text-xs text-muted">{book.authorName}</p>
        <p className="mt-2 text-sm font-semibold">{formatPrice(book.price)}</p>
        <div className="mt-auto flex items-center gap-3 pt-3">
          <AddToCartButton book={book} size="sm" showIcon />
          <button type="button" onClick={onRemove} className="text-xs text-muted hover:text-foreground">
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

/** Resolves saved ids against the catalogue passed from the server. */
export function WishlistList({ books }: { books: Book[] }) {
  const wishlist = useWishlist();
  const saved = books.filter((book) => wishlist.has(book.id));

  if (saved.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-line bg-surface px-6 py-14 text-center">
        <p className="font-serif text-xl">No saved books yet</p>
        <p className="mt-2 text-sm text-muted">Tap the heart on any book to keep it here for later.</p>
        <ButtonLink href="/books" size="sm" className="mt-5">
          Browse the catalogue
        </ButtonLink>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {saved.map((book) => (
        <WishlistItem key={book.id} book={book} onRemove={() => wishlist.remove(book.id)} />
      ))}
    </ul>
  );
}
