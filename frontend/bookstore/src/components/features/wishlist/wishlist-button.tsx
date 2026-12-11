"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import heartIcon from "@/assets/icons/heart-sm.svg";
import { Icon } from "@/components/common/icon";
import { isSignedIn } from "@/lib/auth/session";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { cn } from "@/lib/utils/cn";

export function WishlistButton({
  bookId,
  className,
  count,
  showLabel = false,
}: {
  bookId: string;
  className?: string;
  count?: number;
  showLabel?: boolean;
}) {
  const router = useRouter();
  const wishlist = useWishlist();
  const saved = wishlist.has(bookId);
  const shownCount = wishlist.count(bookId, count);
  const countLabel = shownCount === undefined ? "" : ` (${shownCount.toLocaleString("vi-VN")})`;

  function handleClick() {
    // The wishlist API is for signed-in users only.
    if (!isSignedIn()) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    wishlist.toggle(bookId, shownCount);
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={
        showLabel
          ? `${saved ? "Đã thích" : "Yêu thích"}${countLabel}`
          : saved
            ? "Xóa khỏi danh sách yêu thích"
            : "Thêm vào danh sách yêu thích"
      }
      onClick={handleClick}
      className={cn(
        showLabel
          ? "inline-flex h-10 w-auto items-center justify-center gap-2 rounded-pill bg-transparent px-4 text-sm font-medium text-foreground shadow-none transition-colors hover:bg-cream"
          : "flex size-8 items-center justify-center rounded-pill bg-background/90 shadow-xs transition-transform hover:scale-105",
        className,
      )}
    >
      {saved ? (
        <Icon name="heart" size={15} fill="currentColor" className="text-danger" />
      ) : (
        <Image src={heartIcon} alt="" className="h-auto w-auto" />
      )}
      {showLabel && (
        <span>
          {saved ? "Đã thích" : "Yêu thích"}
          {countLabel}
        </span>
      )}
    </button>
  );
}
