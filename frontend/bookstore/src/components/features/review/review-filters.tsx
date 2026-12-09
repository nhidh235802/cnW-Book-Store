import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { reviewParams, type ReviewFilters } from "@/lib/utils/review-filters";

interface ReviewFilterBarProps {
  filters: ReviewFilters;
  basePath: string;
}

/** Stars, photos and verified-purchase chips. Changing one goes back to page 1 without scrolling. */
export function ReviewFilterBar({ filters, basePath }: ReviewFilterBarProps) {
  function href(change: Partial<ReviewFilters>) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(reviewParams({ ...filters, ...change }))) {
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const chips = [
    { label: "Tất cả mức sao", active: !filters.stars, change: { stars: undefined } },
    ...[5, 4, 3, 2, 1].map((stars) => ({ label: `${stars} ★`, active: filters.stars === stars, change: { stars } })),
    { label: "Có ảnh", active: filters.photos, change: { photos: !filters.photos } },
    { label: "Đã mua hàng", active: filters.verified, change: { verified: !filters.verified } },
  ];

  return (
    <nav aria-label="Lọc đánh giá" className="mb-6 flex flex-wrap gap-2">
      {chips.map((chip) => (
        <Link
          key={chip.label}
          href={href(chip.change)}
          scroll={false}
          aria-current={chip.active ? "true" : undefined}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-xs transition-colors",
            chip.active ? "border-primary bg-primary text-white" : "border-line bg-surface",
          )}
        >
          {chip.label}
        </Link>
      ))}
    </nav>
  );
}
