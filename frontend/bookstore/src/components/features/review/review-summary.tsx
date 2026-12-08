import type { ReactNode } from "react";
import { Stars } from "@/components/common/rating";

interface ReviewSummaryProps {
  rating: number;
  reviewCount: number;
  /** Shown under the score: the "write a review" control. */
  action?: ReactNode;
  /** Filters and the list itself. */
  children: ReactNode;
}

export function ReviewSummary({ rating, reviewCount, action, children }: ReviewSummaryProps) {
  return (
    <div className="grid gap-10 md:grid-cols-[260px_1fr]">
      <div>
        <p className="font-serif text-5xl">{rating.toFixed(1)}</p>
        <Stars value={rating} className="mt-2" />
        <p className="mt-1 text-xs text-muted">Dựa trên {reviewCount.toLocaleString("vi-VN")} lượt đánh giá</p>
        {action && <div className="mt-6">{action}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
