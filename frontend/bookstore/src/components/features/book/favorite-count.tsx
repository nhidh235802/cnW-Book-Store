import { Icon } from "@/components/common/icon";

/** How many readers saved the book. Comes with the cached catalogue, so it can lag by a few minutes. */
export function FavoriteCount({ count }: { count: number }) {
  const label = `Saved by ${count.toLocaleString("en-US")} ${count === 1 ? "reader" : "readers"}`;
  return (
    <span title={label} aria-label={label} role="img" className="flex items-center gap-1 text-label text-muted">
      <Icon name="heart" size={12} />
      {count.toLocaleString("en-US")}
    </span>
  );
}
