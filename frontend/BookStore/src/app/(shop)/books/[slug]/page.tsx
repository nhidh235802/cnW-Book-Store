import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/common/book-cover";
import { SectionHeader } from "@/components/common/section-header";
import { Stars } from "@/components/common/rating";
import { BookGrid } from "@/components/features/book/book-card";
import { PurchasePanel } from "@/components/features/book/purchase-panel";
import { ReviewSummary } from "@/components/features/review/review-summary";
import {
  getBestSellers,
  getBookBySlug,
  getCategories,
  getRelatedBooks,
  getReviewsByBook,
  staticParamsOrPlaceholder,
} from "@/lib/api/catalog";
import { formatPrice } from "@/lib/utils/format-price";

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
  in_stock: "In stock",
  low_stock: "Only a few left",
  out_of_stock: "Out of stock",
};

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function BookDetailPageContent({ params }: { params: PageProps<"/books/[slug]">["params"] }) {
  const book = await getBookBySlug((await params).slug);
  if (!book) notFound();

  const [categories, related, reviews] = await Promise.all([
    getCategories(),
    getRelatedBooks(book.id),
    getReviewsByBook(book.id),
  ]);
  const category = categories.find((c) => c.id === book.categoryId);

  const details = [
    ["Format", book.format],
    ["Pages", book.pages || "—"],
    ["Publisher", book.publisher || "—"],
    ["Published", book.publishedYear ?? "—"],
    ["Language", book.language || "—"],
    ["ISBN", book.isbn || "—"],
  ];

  return (
    <>
      <div className="container-page py-10">
        <nav aria-label="Breadcrumb" className="mb-8 text-xs text-muted">
          <Link href="/books" className="hover:text-foreground">Books</Link>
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
          <div className="flex items-center justify-center bg-[#f1ede4] px-[18%] py-[12%]">
            <BookCover title={book.title} authorName={book.authorName} cover={book.cover} image={book.coverUrl} />
          </div>

          <div>
            {book.badge && <p className="eyebrow mb-3 text-accent">{book.badge}</p>}
            <h1 className="font-serif text-4xl leading-tight sm:text-5xl">{book.title}</h1>
            {book.subtitle && <p className="mt-2 font-serif text-xl text-muted">{book.subtitle}</p>}
            <p className="mt-3 text-sm text-muted">
              by{" "}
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
              <span>({book.reviewCount.toLocaleString("en-US")} ratings)</span>
            </div>

            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-3xl font-semibold">{formatPrice(book.price)}</span>
              {book.originalPrice && book.originalPrice > book.price && (
                <span className="text-sm text-muted line-through">{formatPrice(book.originalPrice)}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">
              {STOCK_LABELS[book.stockStatus]}
              {book.stock > 0 && ` · ${book.stock} copies ready to ship`}
            </p>

            <p className="mt-6 max-w-xl text-sm leading-relaxed whitespace-pre-line text-muted">{book.description}</p>

            <div className="mt-8">
              <PurchasePanel book={book} />
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-3 border-t border-line pt-6 text-sm sm:grid-cols-3">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="eyebrow text-[9px]">{label}</dt>
                  <dd className="mt-1">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <section className="border-t border-line bg-cream py-16">
        <div className="container-page">
          <SectionHeader eyebrow="Reader appraisals" title="Reviews" />
          <ReviewSummary
            rating={book.rating}
            reviewCount={book.reviewCount}
            breakdown={book.ratingBreakdown}
            recommendPercent={book.recommendPercent}
            reviews={reviews}
          />
        </div>
      </section>

      {related.length > 0 && (
        <section className="py-16">
          <div className="container-page">
            <SectionHeader
              eyebrow="From the same shelf"
              title="You May Also Like"
              action={category && { href: `/categories/${category.slug}`, label: `More ${category.name}` }}
            />
            <BookGrid books={related} />
          </div>
        </section>
      )}
    </>
  );
}

export default function BookDetailPage({ params }: PageProps<"/books/[slug]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Loading…</p>}>
      <BookDetailPageContent params={params} />
    </Suspense>
  );
}
