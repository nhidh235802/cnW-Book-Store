"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import heartIcon from "@/assets/icons/heart-sm.svg";
import { Icon } from "@/components/common/icon";
import { isSignedIn } from "@/lib/auth/session";
import { useWishlist } from "@/lib/hooks/use-wishlist";
import { cn } from "@/lib/utils/cn";

export function WishlistButton({ bookId, className }: { bookId: string; className?: string }) {
  const router = useRouter();
  const wishlist = useWishlist();
  const saved = wishlist.has(bookId);

  function handleClick() {
    // The wishlist API is for signed-in users only.
    if (!isSignedIn()) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    wishlist.toggle(bookId);
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Xóa khỏi danh sách yêu thích" : "Thêm vào danh sách yêu thích"}
      onClick={handleClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-pill bg-background/90 shadow-xs transition-transform hover:scale-105",
        className,
      )}
    >
      {saved ? (
        <Icon name="heart" size={15} fill="currentColor" className="text-danger" />
      ) : (
        <Image src={heartIcon} alt="" className="h-auto w-auto" />
      )}
    </button>
  );
}
