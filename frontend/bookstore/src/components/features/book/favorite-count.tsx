"use client";

import { Icon } from "@/components/common/icon";
import { useWishlist } from "@/lib/hooks/use-wishlist";

/**
 * How many readers saved the book. `count` comes with the cached catalogue, so it can lag by a few
 * minutes; the user's own clicks show at once.
 */
export function FavoriteCount({ bookId, count }: { bookId: string; count: number }) {
  const shown = useWishlist().count(bookId, count) ?? count;
  const label = `Được ${shown.toLocaleString("vi-VN")} độc giả yêu thích`;
  return (
    <span title={label} aria-label={label} role="img" className="flex items-center gap-1 text-label text-muted">
      <Icon name="heart" size={12} />
      {shown.toLocaleString("vi-VN")}
    </span>
  );
}
