import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionHeader } from "@/components/common/section-header";
import { Pagination } from "@/components/features/book/pagination";
import { ReviewFilterBar } from "@/components/features/review/review-filters";
import { ReviewList } from "@/components/features/review/review-list";
import { getLatestReviews } from "@/lib/api/catalog";
import { readReviewFilters, reviewParams } from "@/lib/utils/review-filters";

export const metadata: Metadata = {
  title: "Đánh giá của độc giả",
  description: "Những đánh giá mới nhất từ độc giả.",
};

const PATH = "/reviews";

// Reads the query string, so it streams in behind <Suspense>.
async function LatestReviews({ searchParams }: { searchParams: PageProps<"/reviews">["searchParams"] }) {
  const filters = readReviewFilters(await searchParams);
  const { items, page, totalPages } = await getLatestReviews(filters);
  const filtered = filters.stars || filters.photos || filters.verified;

  return (
    <>
      <ReviewFilterBar filters={filters} basePath={PATH} />
      <ReviewList reviews={items} emptyText={filtered ? "Không có đánh giá phù hợp với bộ lọc." : "Chưa có đánh giá nào."} />
      <Pagination page={page} totalPages={totalPages} basePath={PATH} params={reviewParams(filters)} />
    </>
  );
}

export default function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  return (
    <div className="container-page max-w-3xl py-12">
      <SectionHeader eyebrow="Chia sẻ từ độc giả" title="Đánh giá mới nhất" />
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <LatestReviews searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
