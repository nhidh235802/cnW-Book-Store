"use client";

import Image from "next/image";
import { useState } from "react";
import cartAddIcon from "@/assets/icons/cart-add.svg";
import { Button } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { useCart } from "@/lib/hooks/use-cart";
import type { Book } from "@/types/book";

interface AddToCartButtonProps {
  book: Pick<Book, "id" | "slug" | "title" | "authorName" | "price" | "cover" | "coverImage">;
  label?: string;
  quantity?: number;
  size?: "xs" | "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

export function AddToCartButton({
  book,
  label = "Add to cart",
  quantity = 1,
  size = "xs",
  showIcon = false,
  className,
}: AddToCartButtonProps) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  function handleClick() {
    addItem(
      {
        bookId: book.id,
        slug: book.slug,
        title: book.title,
        authorName: book.authorName,
        price: book.price,
        cover: book.cover,
        coverImage: book.coverImage,
      },
      quantity,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <Button size={size} onClick={handleClick} className={className}>
      {showIcon &&
        (added ? (
          <Icon name="check" size={size === "xs" ? 12 : 16} />
        ) : (
          <Image src={cartAddIcon} alt="" />
        ))}
      {added ? "Added" : label}
    </Button>
  );
}
