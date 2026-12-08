import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionHeader } from "@/components/common/section-header";
import { Stars } from "@/components/common/rating";
import { BookGrid } from "@/components/features/book/book-card";
import { BookGallery } from "@/components/features/book/book-gallery";
import { FavoriteCount } from "@/components/features/book/favorite-count";
import { PurchasePanel } from "@/components/features/book/purchase-panel";
import { Pagination } from "@/components/features/book/pagination";
import { RecommendedBooks } from "@/components/features/book/recommended-books";
import { ReviewFilterBar } from "@/components/features/review/review-filters";
import { ReviewList } from "@/components/features/review/review-list";
import { ReviewSummary } from "@/components/features/review/review-summary";
import { WriteReview } from "@/components/features/review/write-review";
import {
  getBestSellers,
  getBookBySlug,
  getRelatedBooks,
  getReviewsByBook,
  staticParamsOrPlaceholder,
} from "@/lib/api/catalog";
import { formatPrice } from "@/lib/utils/format-price";
import { readReviewFilters, reviewParams } from "@/lib/utils/review-filters";

// Prerender the best sellers; every other book renders on its first visit.
export async function generateStaticParams() {
  const books = await getBestSellers(20);
  return staticParamsOrPlaceholder("slug", books.map((book) => book.slug));
}

export async function generateMetadata({ params }: PageProps<"/books/[slug]">): Promise<Metadata> {
  const book = await getBookBySlug((await params).slug);
  return book ? { title: book.title, description: book.description.slice(0, 160) } : {};
}

const STOCK_LABELS = {
  in_stock: "Còn hàng",
  low_stock: "Chỉ còn ít",
  out_of_stock: "Hết hàng",
};

// Reads the query string (review filters), so it has its own <Suspense> boundary.
async function BookReviews({ slug, searchParams }: { slug: string } & Pick<PageProps<"/books/[slug]">, "searchParams">) {
  const filters = readReviewFilters(await searchParams);
  const { items, page, totalPages } = await getReviewsByBook(slug, filters);
  const path = `/books/${slug}`;
  const filtered = filters.stars || filters.photos || filters.verified;

  return (
    <>
      <ReviewFilterBar filters={filters} basePath={path} />
      <ReviewList
        reviews={items}
        emptyText={filtered ? "Không có đánh giá phù hợp với bộ lọc." : "Chưa có đánh giá nào — hãy là người đầu tiên chia sẻ nhé."}
      />
      <Pagination page={page} totalPages={totalPages} basePath={path} params={reviewParams(filters)} hash="reviews" />
    </>
  );
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function BookDetailPageContent({ params, searchParams }: PageProps<"/books/[slug]">) {
  const book = await getBookBySlug((await params).slug);
  if (!book) notFound();

  const related = await getRelatedBooks(book.slug);
  const category = book.categorySlug ? { slug: book.categorySlug, name: book.categoryName } : undefined;

  const details = [
    ["Số trang", book.pages || "—"],
    [
      "Nhà xuất bản",
      book.publisherId ? (
        <Link href={`/books?publisherId=${book.publisherId}`} className="underline-offset-4 hover:underline">
          {book.publisher}
        </Link>
      ) : (
        book.publisher || "—"
      ),
    ],
    ["Năm xuất bản", book.publishedYear ?? "—"],
    ["Ngôn ngữ", book.language || "—"],
  ];

  return (
    <>
      <div className="container-page py-10">
        <nav aria-label="Đường dẫn" className="mb-8 text-xs text-muted">
          <Link href="/books" className="hover:text-foreground">Sách</Link>
          {category && (
            <>
              {" / "}
              <Link href={`/categories/${category.slug}`} className="hover:text-foreground">
                {category.name}
              </Link>
            </>
          )}
          {" / "}
          <span className="text-foreground">{book.title}</span>
        </nav>

        <div className="grid gap-12 md:grid-cols-[minmax(0,420px)_1fr]">
          <BookGallery
            key={book.id}
            title={book.title}
            authorName={book.authorName}
            cover={book.cover}
            coverUrl={book.coverUrl}
            images={book.images}
          />

          <div>
            {book.badge && <p className="eyebrow mb-3 text-accent">{book.badge}</p>}
            <h1 className="font-serif text-4xl leading-tight sm:text-5xl">{book.title}</h1>
            <p className="mt-3 text-sm text-muted">
              bởi{" "}
              {book.authorId ? (
                <Link href={`/authors/${book.authorId}`} className="text-foreground underline-offset-4 hover:underline">
                  {book.authorName}
                </Link>
              ) : (
                book.authorName
              )}
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted">
              <Stars value={book.rating} />
              <span className="font-medium text-foreground">{book.rating.toFixed(1)}</span>
              <span>({book.reviewCount.toLocaleString("vi-VN")} lượt đánh giá)</span>
              {book.favoriteCount !== undefined && <FavoriteCount count={book.favoriteCount} />}
            </div>

            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-3xl font-semibold">{formatPrice(book.price)}</span>
              {book.originalPrice && book.originalPrice > book.price && (
                <span className="text-sm text-muted line-through">{formatPrice(book.originalPrice)}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">
              {STOCK_LABELS[book.stockStatus]}
              {book.stock > 0 && ` · ${book.stock} cuốn sẵn sàng giao`}
            </p>

            <p className="mt-6 max-w-xl text-sm leading-relaxed whitespace-pre-line text-muted">{book.description}</p>

            <div className="mt-8">
              <PurchasePanel book={book} />
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-3 border-t border-line pt-6 text-sm sm:grid-cols-3">
              {details.map(([label, value]) => (
                <div key={String(label)}>
                  <dt className="eyebrow text-[9px]">{label}</dt>
                  <dd className="mt-1">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <section id="reviews" className="border-t border-line bg-cream py-16">
        <div className="container-page">
          <SectionHeader eyebrow="Đánh giá từ độc giả" title="Đánh giá" />
          <ReviewSummary
            rating={book.rating}
            reviewCount={book.reviewCount}
            action={<WriteReview key={book.id} bookId={book.id} slug={book.slug} />}
          >
            <Suspense fallback={<p className="text-sm text-muted">Đang tải đánh giá…</p>}>
              <BookReviews slug={book.slug} searchParams={searchParams} />
            </Suspense>
          </ReviewSummary>
        </div>
      </section>

      {related.length > 0 && (
        <section className="py-16">
          <div className="container-page">
            <SectionHeader
              eyebrow="Cùng danh mục"
              title="Có thể bạn cũng thích"
              action={category && { href: `/categories/${category.slug}`, label: `Xem thêm: ${category.name}` }}
            />
            <BookGrid books={related} />
          </div>
        </section>
      )}

      <RecommendedBooks key={book.id} skip={[book.id, ...related.map((item) => item.id)]} className="border-t border-line" />
    </>
  );
}

export default function BookDetailPage(props: PageProps<"/books/[slug]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Đang tải…</p>}>
      <BookDetailPageContent {...props} />
    </Suspense>
  );
}
