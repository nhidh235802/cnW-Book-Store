import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Stars } from "@/components/common/rating";
import { AccountSection } from "@/components/features/account/account-section";
import { Pagination } from "@/components/features/book/pagination";
import { ReviewPhotos } from "@/components/features/review/review-list";
import { getMyReviews } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Đánh giá của tôi" };

const PATH = "/account/reviews";

// Reads the query string, so it streams in behind <Suspense>.
async function MyReviews({ searchParams }: { searchParams: PageProps<"/account/reviews">["searchParams"] }) {
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const { reviews, meta } = await getMyReviews(page);

  return (
    <>
      {reviews.length === 0 ? (
        <p className="text-sm text-muted">Bạn chưa viết đánh giá nào. Hãy mở trang sách để viết đánh giá.</p>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
          {reviews.map((review) => (
            <li key={review.id} className="py-5">
              <p className="font-serif text-lg break-words">
                {review.bookSlug ? (
                  <Link href={`/books/${review.bookSlug}`} className="underline-offset-4 hover:underline">
                    {review.bookTitle}
                  </Link>
                ) : (
                  (review.bookTitle ?? "Sách không còn được bán")
                )}
              </p>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                <Stars value={review.rating} size={12} />
                {formatDate(review.createdAt)}
              </div>
              {review.title && <p className="mt-3 text-sm font-medium break-words">{review.title}</p>}
              {review.content && (
                <p className="mt-1 text-sm break-words whitespace-pre-line text-muted">{review.content}</p>
              )}
              {review.imageUrls.length > 0 && (
                <ReviewPhotos urls={review.imageUrls.filter((url) => /^https?:\/\//i.test(url))} writer="bạn" />
              )}            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={meta?.totalPages ?? 1} basePath={PATH} params={{}} />
    </>
  );
}

export default function MyReviewsPage({ searchParams }: PageProps<"/account/reviews">) {
  return (
    <AccountSection title="Đánh giá của tôi" description="Đánh giá của bạn hiển thị công khai trên trang sách.">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <MyReviews searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
