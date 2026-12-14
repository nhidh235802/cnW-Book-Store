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
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <aside className="rounded-2xl border border-line bg-[#FCFBF7] p-6 shadow-[0_2px_10px_-3px_rgba(28,25,23,0.05)] lg:col-span-4">
        <p className="font-serif text-4xl font-bold text-foreground">{rating.toFixed(1)}</p>
        <Stars value={rating} className="mt-2" />
        <p className="mt-1 text-xs text-muted">Dựa trên {reviewCount.toLocaleString("vi-VN")} lượt đánh giá</p>
        {action && <div className="mt-6">{action}</div>}
      </aside>
      <div className="min-w-0 lg:col-span-8">{children}</div>
    </div>
  );
}
