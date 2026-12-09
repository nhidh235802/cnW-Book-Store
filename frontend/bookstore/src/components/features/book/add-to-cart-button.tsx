"use client";

import Image from "next/image";
import { useState } from "react";
import cartAddIcon from "@/assets/icons/cart-add.svg";
import { Button } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { useCart } from "@/lib/hooks/use-cart";
import type { Book } from "@/types/book";

interface AddToCartButtonProps {
  book: Pick<Book, "id" | "title" | "stockStatus">;
  label?: string;
  quantity?: number;
  size?: "xs" | "sm" | "md" | "lg";
  variant?: "primary" | "brand";
  showIcon?: boolean;
  className?: string;
}

export function AddToCartButton({
  book,
  label = "Thêm vào giỏ",
  quantity = 1,
  size = "xs",
  variant = "primary",
  showIcon = false,
  className,
}: AddToCartButtonProps) {
  const { addItem, error } = useCart();
  const [state, setState] = useState<"idle" | "adding" | "added" | "failed">("idle");
  const soldOut = book.stockStatus === "out_of_stock";

  async function handleClick() {
    setState("adding");
    const ok = await addItem(book.id, quantity);
    setState(ok ? "added" : "failed");
    setTimeout(() => setState("idle"), 1500);
  }

  const text = soldOut
    ? "Hết hàng"
    : { idle: label, adding: "Đang thêm…", added: "Đã thêm", failed: "Thử lại" }[state];

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={soldOut || state === "adding"}
      aria-label={`${label}: ${book.title}`}
      title={state === "failed" ? error : undefined}
      className={className}
    >
      {showIcon &&
        !soldOut &&
        (state === "added" ? (
          <Icon name="check" size={size === "xs" ? 12 : 16} />
        ) : (
          <Image src={cartAddIcon} alt="" className="h-auto w-auto" />
        ))}
      {text}
    </Button>
  );
}
