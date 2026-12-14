"use client";

import Link from "next/link";
import { useState } from "react";
import { BookCover } from "@/components/common/book-cover";
import { Button, ButtonLink } from "@/components/common/button";
import { useCart } from "@/lib/hooks/use-cart";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { formatPrice } from "@/lib/utils/format-price";
import type { Book } from "@/types/book";

function WishlistItem({ book, onRemove }: { book: Book; onRemove: () => void }) {
  const cart = useCart();
  const [moving, setMoving] = useState(false);
  const [failed, setFailed] = useState(false);
  const soldOut = book.stockStatus === "out_of_stock";

  async function handleMoveToCart() {
    setMoving(true);
    const added = await cart.addItem(book.id);
    setFailed(!added);
    setMoving(false);
    // Only leaves the wishlist once it is safely in the cart.
    if (added) onRemove();
  }

  return (
    <li className="flex gap-4 rounded-sm border border-line bg-surface p-4">
      <Link href={`/books/${book.slug}`} className="w-20 shrink-0">
        <BookCover title={book.title} authorName={book.authorName} cover={book.cover} image={book.coverUrl} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col break-words">
        <Link href={`/books/${book.slug}`} className="font-serif text-lg leading-tight hover:underline">
          {book.title}
        </Link>
        <p className="mt-2 text-sm font-semibold">{formatPrice(book.price)}</p>
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          <Button size="sm" onClick={handleMoveToCart} disabled={soldOut || moving}>
            {soldOut ? "Hết hàng" : moving ? "Đang chuyển…" : "Chuyển vào giỏ hàng"}
          </Button>
          <button type="button" onClick={onRemove} className="text-xs text-muted hover:text-foreground">
            Xóa
          </button>
        </div>
        {failed && <p className="mt-2 text-xs text-[#9a3a2a]">{cart.error ?? "Không thể thêm sách này vào giỏ hàng."}</p>}
      </div>
    </li>
  );
}

/** The signed-in user's wishlist, loaded from GET /users/me/favorites. */
export function WishlistList() {
  const wishlist = useWishlist();

  if (wishlist.loading) {
    return <p className="text-sm text-muted">Đang tải danh sách yêu thích…</p>;
  }

  if (wishlist.books.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-line bg-surface px-6 py-14 text-center">
        <p className="font-serif text-xl">Chưa có sách yêu thích</p>
        <p className="mt-2 text-sm text-muted">Nhấn biểu tượng trái tim trên sách để lưu lại.</p>
        {wishlist.error && <p className="mt-2 text-xs text-[#9a3a2a]">{wishlist.error}</p>}
        <ButtonLink href="/books" size="sm" className="mt-5">
          Khám phá danh mục sách
        </ButtonLink>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {wishlist.books.map((book) => (
        <WishlistItem key={book.id} book={book} onRemove={() => wishlist.remove(book.id)} />
      ))}
    </ul>
  );
}
