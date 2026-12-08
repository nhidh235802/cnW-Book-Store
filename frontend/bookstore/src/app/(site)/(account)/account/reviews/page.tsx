import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Stars } from "@/components/common/rating";
import { AccountSection } from "@/components/features/account/account-section";
import { Pagination } from "@/components/features/book/pagination";
import { ReviewPhotos } from "@/components/features/review/review-list";
import { getMyReviews } from "@/lib/api/account";
import type { MemberReviewDto } from "@/lib/api/dto";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Đánh giá của tôi" };

const PATH = "/account/reviews";

const STATUS: Record<MemberReviewDto["status"], { label: string; style: string }> = {
  pending: { label: "Đang chờ duyệt", style: "bg-accent-soft text-[#7a5a1f]" },
  approved: { label: "Đã đăng", style: "bg-[#e3efe4] text-[#2f6a3a]" },
  rejected: { label: "Chưa được đăng", style: "bg-[#f4e1dc] text-[#9a3a2a]" },
};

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
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 font-serif text-lg break-words">
                  {review.bookSlug ? (
                    <Link href={`/books/${review.bookSlug}`} className="underline-offset-4 hover:underline">
                      {review.bookTitle}
                    </Link>
                  ) : (
                    (review.bookTitle ?? "Sách không còn được bán")
                  )}
                </p>
                <span
                  className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUS[review.status].style)}
                >
                  {STATUS[review.status].label}
                </span>
              </div>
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
              )}
              {review.status === "rejected" && review.rejectReason && (
                <p className="mt-3 text-sm">
                  <span className="text-muted">Lý do:</span> {review.rejectReason}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={meta?.totalPages ?? 1} basePath={PATH} params={{}} />
    </>
  );
}

export default function MyReviewsPage({ searchParams }: PageProps<"/account/reviews">) {
  return (
    <AccountSection title="Đánh giá của tôi" description="Đánh giá sẽ hiển thị trên cửa hàng sau khi được duyệt.">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <MyReviews searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
