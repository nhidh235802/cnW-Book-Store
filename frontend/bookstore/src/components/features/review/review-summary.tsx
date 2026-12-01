import { Stars } from "@/components/common/rating";
import { formatDate } from "@/lib/utils/format-date";
import type { Review } from "@/types/book";

interface ReviewSummaryProps {
  rating: number;
  reviewCount: number;
  /** Percentage of ratings per star (1–5), from the API. */
  breakdown: Record<number, number>;
  recommendPercent?: number;
  reviews: Review[];
}

export function ReviewSummary({ rating, reviewCount, breakdown, recommendPercent, reviews }: ReviewSummaryProps) {
  const hasBreakdown = Object.keys(breakdown).length > 0;

  return (
    <div className="grid gap-10 md:grid-cols-[260px_1fr]">
      <div>
        <p className="font-serif text-5xl">{rating.toFixed(1)}</p>
        <Stars value={rating} className="mt-2" />
        <p className="mt-1 text-xs text-muted">Based on {reviewCount.toLocaleString("en-US")} ratings</p>
        <ul className="mt-6 space-y-1.5">
          {hasBreakdown && [5, 4, 3, 2, 1].map((stars) => {
            const percent = breakdown[stars] ?? 0;
            return (
              <li key={stars} className="flex items-center gap-2 text-[11px] text-muted">
                <span className="w-3">{stars}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
                  <span className="block h-full bg-accent" style={{ width: `${percent}%` }} />
                </span>
                <span className="w-8 text-right">{percent}%</span>
              </li>
            );
          })}
        </ul>
        {recommendPercent ? (
          <p className="mt-4 text-xs text-muted">{recommendPercent}% of readers recommend this book</p>
        ) : null}
      </div>

      <ul className="divide-y divide-line">
        {reviews.length === 0 && (
          <li className="py-4 text-sm text-muted">No written reviews yet — be the first to share yours.</li>
        )}
        {reviews.map((review) => (
          <li key={review.id} className="py-5 first:pt-0">
            <div className="flex items-center justify-between gap-4">
              <Stars value={review.rating} size={12} />
              <span className="text-[11px] text-muted">{formatDate(review.date, "short")}</span>
            </div>
            <h4 className="mt-2 font-serif text-base">{review.title}</h4>
            <p className="mt-1 text-sm leading-relaxed text-muted">{review.content}</p>
            <p className="mt-2 text-[11px] font-medium">
              {review.userName}
              {review.verifiedPurchase && <span className="ml-2 font-normal text-muted">· Verified purchase</span>}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
