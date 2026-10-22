import { Stars } from "@/components/common/rating";
import { formatDate } from "@/lib/utils/format-date";
import type { Review } from "@/types/book";

interface ReviewSummaryProps {
  rating: number;
  reviewCount: number;
  reviews: Review[];
}

export function ReviewSummary({ rating, reviewCount, reviews }: ReviewSummaryProps) {
  const distribution = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((review) => review.rating === stars).length,
  }));

  return (
    <div className="grid gap-10 md:grid-cols-[260px_1fr]">
      <div>
        <p className="font-serif text-5xl">{rating.toFixed(1)}</p>
        <Stars value={rating} className="mt-2" />
        <p className="mt-1 text-xs text-muted">Based on {reviewCount.toLocaleString("en-US")} ratings</p>
        <ul className="mt-6 space-y-1.5">
          {distribution.map(({ stars, count }) => (
            <li key={stars} className="flex items-center gap-2 text-[11px] text-muted">
              <span className="w-3">{stars}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
                <span
                  className="block h-full bg-accent"
                  style={{ width: reviews.length ? `${(count / reviews.length) * 100}%` : 0 }}
                />
              </span>
              <span className="w-4 text-right">{count}</span>
            </li>
          ))}
        </ul>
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
            <p className="mt-2 text-[11px] font-medium">{review.userName}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
