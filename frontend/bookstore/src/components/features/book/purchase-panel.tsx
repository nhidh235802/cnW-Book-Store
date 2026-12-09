"use client";

import { useState } from "react";
import { QuantityStepper } from "@/components/features/cart/cart-item-row";
import { WishlistButton } from "@/components/features/wishlist/wishlist-button";
import type { BookDetail } from "@/types/book";
import { AddToCartButton } from "./add-to-cart-button";

export function PurchasePanel({ book }: { book: BookDetail }) {
  const [quantity, setQuantity] = useState(1);
  const inStock = book.stockStatus !== "out_of_stock" && book.stock > 0;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <QuantityStepper
        value={quantity}
        max={Math.max(1, book.stock)}
        onChange={setQuantity}
        disabled={!inStock}
      />
      <AddToCartButton
        book={book}
        quantity={quantity}
        size="lg"
        variant="brand"
        showIcon
        className="flex-1 sm:flex-none bg-[#1F4A3C] hover:bg-[#17382D]"
      />
      <WishlistButton bookId={book.id} className="size-12 border border-line shadow-none" />
      {!inStock && <p className="w-full text-xs text-[#9a3a2a]">Hiện đã hết hàng.</p>}
    </div>
  );
}
