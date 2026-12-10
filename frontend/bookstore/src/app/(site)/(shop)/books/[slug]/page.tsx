import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionHeader } from "@/components/common/section-header";
import { Stars } from "@/components/common/rating";
import { BookCarouselRow } from "@/components/features/book/book-carousel-row";
import { BookDescription } from "@/components/features/book/book-description";
import { BookGallery } from "@/components/features/book/book-gallery";
import { PurchasePanel } from "@/components/features/book/purchase-panel";
import { Pagination } from "@/components/features/book/pagination";
import { RecommendedBooks } from "@/components/features/book/recommended-books";
import { ReviewCountLink } from "@/components/features/review/review-count-link";
import { ReviewFilterBar } from "@/components/features/review/review-filters";
import { ReviewList } from "@/components/features/review/review-list";
import { ReviewSummary } from "@/components/features/review/review-summary";
import { WriteReview } from "@/components/features/review/write-review";
import { WishlistButton } from "@/components/features/wishlist/wishlist-button";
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

function formatCompactCount(value: number) {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}k`;
  }
  return value.toLocaleString("vi-VN");
}

function separateDescriptionMetadata(description: string) {
  let format: string | undefined;
  let isbn: string | undefined;
  const paragraphs = description.split(/\n\s*\n/);
  const visibleParagraphs = paragraphs.flatMap((paragraph) => {
    const remaining = paragraph
      .split(/\s+\|\s+/)
      .filter((field) => {
        const match = field.match(/^(Hình thức|ISBN):\s*(.+)$/i);
        if (!match) return true;

        if (match[1].toLowerCase() === "isbn") isbn = match[2].trim();
        else format = match[2].trim();
        return false;
      });

    return remaining.length > 0 ? [remaining.join(" | ")] : [];
  });

  return { description: visibleParagraphs.join("\n\n").trim(), format, isbn };
}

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
        emptyClassName="rounded-2xl border border-dashed border-line bg-surface/50 px-4 py-10 text-center text-sm text-muted"
      />
      <Pagination page={page} totalPages={totalPages} basePath={path} params={reviewParams(filters)} hash="reviews" />
    </>
  );
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function BookDetailPageContent({ params, searchParams }: PageProps<"/books/[slug]">) {
  const book = await getBookBySlug((await params).slug);
  if (!book) notFound();

  const related = await getRelatedBooks(book.slug, 10);
  const category = book.categorySlug ? { slug: book.categorySlug, name: book.categoryName } : undefined;
  const bookMetadata = separateDescriptionMetadata(book.description);
  const discountPercent =
    book.originalPrice && book.originalPrice > book.price
      ? Math.round(((book.originalPrice - book.price) / book.originalPrice) * 100)
      : 0;

  const details: [string, ReactNode][] = [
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
  if (bookMetadata.format) details.push(["Hình thức", bookMetadata.format]);
  if (bookMetadata.isbn) details.push(["ISBN", bookMetadata.isbn]);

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

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          <div className="mx-auto w-full max-w-[340px] lg:col-span-5">
            <BookGallery
              key={book.id}
              title={book.title}
              authorName={book.authorName}
              cover={book.cover}
              coverUrl={book.coverUrl}
              badge={discountPercent > 0 ? `-${discountPercent}%` : undefined}
              images={book.images}
            />
            <div className="mt-4 flex justify-center">
              <WishlistButton bookId={book.id} count={book.favoriteCount} showLabel />
            </div>
          </div>

          <div className="flex flex-col gap-5 lg:col-span-7">
            <div>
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
              <div className="mt-4 flex flex-wrap items-center text-xs sm:text-sm">
                <ReviewCountLink>
                  <span className="flex items-center gap-2 border-r border-line pr-4">
                    <span className="font-semibold text-[#C85A28]">{book.rating.toFixed(1)}</span>
                    <Stars value={book.rating} size={12} />
                  </span>
                </ReviewCountLink>
                <ReviewCountLink>
                  <span className="flex items-center gap-1.5 border-r border-line px-4">
                    <span className="font-semibold text-foreground">{book.reviewCount.toLocaleString("vi-VN")}</span>
                    <span className="text-muted">Đánh giá</span>
                  </span>
                </ReviewCountLink>
                <div className="flex items-center gap-1.5 pl-4">
                  <span className="text-muted">Đã bán</span>
                  <span className="font-semibold text-foreground">{formatCompactCount(book.soldCount)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-[#FCFBF7] p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-semibold text-[#C85A28]">{formatPrice(book.price)}</span>
                {book.originalPrice && book.originalPrice > book.price && (
                  <span className="text-sm text-muted line-through">{formatPrice(book.originalPrice)}</span>
                )}
                {discountPercent > 0 && (
                  <span className="rounded bg-[#C85A28] px-2 py-0.5 text-xs font-semibold text-white">
                    -{discountPercent}%
                  </span>
                )}
              </div>
              <div className="mt-5">
                <PurchasePanel book={book} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="border-y border-line py-10">
        <div className="container-page">
          <div className="rounded-2xl border border-line bg-[#FCFBF7] p-6 shadow-card sm:p-8">
            <h2 className="font-serif text-2xl font-bold text-stone-900">Chi tiết sản phẩm</h2>
            <dl className="mt-5 grid grid-cols-1 gap-x-12 gap-y-3 border-b border-line pb-6 text-sm sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={String(label)} className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-medium text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
            {bookMetadata.description && (
              <div className="pt-6">
                <h3 className="mb-3 text-base font-bold text-stone-900">Mô tả sản phẩm</h3>
                <BookDescription description={bookMetadata.description} />
              </div>
            )}
          </div>
        </div>
      </section>

      <section id="reviews" className="scroll-mt-24 border-t-0 bg-cream py-12">
        <div className="container-page">
          <SectionHeader title="Đánh giá" />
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
        <section className="py-12">
          <div className="container-page">
            <SectionHeader
              eyebrow="Cùng danh mục"
              title="Có thể bạn cũng thích"
              action={category && { href: `/categories/${category.slug}`, label: `Xem thêm: ${category.name}` }}
            />
            <BookCarouselRow books={related} label="Có thể bạn cũng thích" />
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
