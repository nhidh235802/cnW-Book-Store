"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { QuantityStepper } from "@/components/features/cart/cart-item-row";
import type { BookDetail } from "@/types/book";
import { AddToCartButton } from "./add-to-cart-button";

export function PurchasePanel({ book }: { book: BookDetail }) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const inStock = book.stockStatus !== "out_of_stock" && book.stock > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-sm font-medium text-muted">Số lượng</span>
        <QuantityStepper
          value={quantity}
          max={Math.max(1, book.stock)}
          onChange={setQuantity}
          disabled={!inStock}
        />
        <span className="text-xs text-muted">
          {inStock ? `Còn ${book.stock} cuốn sẵn sàng giao` : "Hiện đã hết hàng."}
        </span>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <AddToCartButton
          book={book}
          label="Thêm vào giỏ hàng"
          quantity={quantity}
          size="lg"
          variant="brand-outline"
          showIcon
          disabled={!inStock}
          className="flex-1 !bg-[#1F4A3C]/10 hover:!bg-[#1F4A3C]/20"
        />
        <AddToCartButton
          book={book}
          label="Mua ngay"
          quantity={quantity}
          size="lg"
          variant="brand"
          disabled={!inStock}
          selected
          onAdded={() => router.push("/checkout")}
          className="flex-1 bg-[#1F4A3C] hover:bg-[#17382D]"
        />
      </div>
    </div>
  );
}
