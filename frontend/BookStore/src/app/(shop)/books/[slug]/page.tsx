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
  getAllBooks,
  getBookBySlug,
  getCategoryBySlug,
  getRelatedBooks,
  getReviewsByBook,
} from "@/lib/api/catalog";
import { formatPrice } from "@/lib/utils/format-price";

export async function generateStaticParams() {
  // Cache Components requires at least one param; other slugs render on demand.
  const books = await getAllBooks().catch(() => []);
  return books.length ? books.map((book) => ({ slug: book.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/books/[slug]">): Promise<Metadata> {
  const book = await getBookBySlug((await params).slug);
  return book ? { title: book.title, description: book.description } : {};
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function BookDetailPageContent({ params }: { params: PageProps<"/books/[slug]">["params"] }) {
  const book = await getBookBySlug((await params).slug);
  if (!book) notFound();

  const [category, related, reviews] = await Promise.all([
    getCategoryBySlug(book.categorySlug),
    getRelatedBooks(book),
    getReviewsByBook(book.slug),
  ]);

  const details = [
    ["Format", book.format],
    ["Pages", book.pages],
    ["Publisher", book.publisher],
    ["Published", book.publishedYear],
    ["Language", book.language],
    ["ISBN", book.isbn],
  ].filter(([, value]) => value !== undefined && value !== "");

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
            <BookCover
              title={book.title}
              authorName={book.authorName}
              cover={book.cover}
              image={book.coverImage}
              sizes="(min-width: 768px) 420px, 100vw"
            />
          </div>

          <div>
            {book.badge && <p className="eyebrow mb-3 text-accent">{book.badge}</p>}
            <h1 className="font-serif text-4xl leading-tight sm:text-5xl">{book.title}</h1>
            <p className="mt-3 text-sm text-muted">
              by{" "}
              {book.authorId ? (
                <Link href={`/authors/${book.authorId}`} className="text-foreground underline-offset-4 hover:underline">
                  {book.authorName}
                </Link>
              ) : (
                <span className="text-foreground">{book.authorName}</span>
              )}
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted">
              <Stars value={book.rating} />
              <span className="font-medium text-foreground">{book.rating.toFixed(1)}</span>
              <span>({book.reviewCount.toLocaleString("en-US")} ratings)</span>
            </div>

            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-3xl font-semibold">{formatPrice(book.price)}</span>
              {book.originalPrice && (
                <span className="text-sm text-muted line-through">{formatPrice(book.originalPrice)}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">
              {book.stock > 0 ? `In stock · ${book.stock} copies ready to ship` : "Out of stock"}
            </p>

            <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted">{book.description}</p>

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
          <ReviewSummary rating={book.rating} reviewCount={book.reviewCount} reviews={reviews} />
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
