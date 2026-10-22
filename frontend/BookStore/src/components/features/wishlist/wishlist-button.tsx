"use client";

import Image from "next/image";
import heartIcon from "@/assets/icons/heart-sm.svg";
import { Icon } from "@/components/common/icon";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { cn } from "@/lib/utils/cn";

export function WishlistButton({ bookId, className }: { bookId: string; className?: string }) {
  const wishlist = useWishlist();
  const saved = wishlist.has(bookId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      onClick={() => wishlist.toggle(bookId)}
      className={cn(
        "flex size-8 items-center justify-center rounded-pill bg-background/90 shadow-xs transition-transform hover:scale-105",
        className,
      )}
    >
      {saved ? (
        <Icon name="heart" size={15} fill="currentColor" className="text-danger" />
      ) : (
        <Image src={heartIcon} alt="" />
      )}
    </button>
  );
}
