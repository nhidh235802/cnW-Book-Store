import Image from "next/image";
import Link from "next/link";
import { BookCover } from "@/components/common/book-cover";
import { RatingBadge } from "@/components/common/rating";
import { WishlistButton } from "@/components/features/wishlist/wishlist-button";
import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format-price";
import type { Book } from "@/types/book";
import { AddToCartButton } from "./add-to-cart-button";
import { FavoriteCount } from "./favorite-count";

interface BookCardProps {
  book: Book;
  /** "compact" matches the Best Sellers row, "feature" the New Arrivals row. */
  variant?: "compact" | "feature";
}

export function BookCard({ book, variant = "compact" }: BookCardProps) {
  const isFeature = variant === "feature";
  const discountPercent =
    book.originalPrice && book.originalPrice > book.price
      ? Math.round(((book.originalPrice - book.price) / book.originalPrice) * 100)
      : 0;

  return (
    <article className="group flex h-full flex-col rounded-card bg-surface p-4 shadow-card transition-shadow hover:shadow-md">
      <div className="relative">
        <Link
          href={`/books/${book.slug}`}
          className={cn(
            "relative flex items-center justify-center overflow-hidden bg-cream",
            isFeature ? "aspect-3/4" : "aspect-2/3",
          )}
        >
          {book.coverUrl ? (
            <Image
              src={book.coverUrl}
              unoptimized
              alt={`${book.title} by ${book.authorName}`}
              fill
              sizes="(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-[64%]">
              <BookCover title={book.title} authorName={book.authorName} cover={book.cover} />
            </div>
          )}
        </Link>
        {discountPercent > 0 && (
          <span className="absolute top-2 left-2 z-10 rounded bg-[#C85A28] px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
            -{discountPercent}%
          </span>
        )}
        <WishlistButton bookId={book.id} count={book.favoriteCount} className="absolute top-2 right-2" />
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center justify-between gap-2">
          <RatingBadge value={book.rating} suffix={isFeature && book.isNewArrival ? "(Mới)" : "/ 5.0"} />
          {book.favoriteCount !== undefined && <FavoriteCount bookId={book.id} count={book.favoriteCount} />}
        </div>
        <h3
          className={cn(
            "mt-1 font-serif text-card-title font-semibold text-black",
            !isFeature && "truncate",
          )}
        >
          <Link href={`/books/${book.slug}`} className="hover:underline">
            {book.title}
          </Link>
        </h3>
        <p className="mt-1 truncate text-meta text-muted">
          {book.authors?.length ? (
            book.authors.map((author, index) => (
              <span key={author.id}>
                {index > 0 && ", "}
                <Link href={`/authors/${author.id}`} className="underline-offset-4 hover:underline">
                  {author.name}
                </Link>
              </span>
            ))
          ) : book.authorId ? (
            <Link href={`/authors/${book.authorId}`} className="underline-offset-4 hover:underline">
              {book.authorName}
            </Link>
          ) : (
            book.authorName
          )}
        </p>
        {/* Wraps on narrow cards, where the price and the button do not fit side by side. */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
          <span className="text-ui font-semibold text-black">{formatPrice(book.price)}</span>
          <AddToCartButton
            book={book}
            label={isFeature ? "Thêm vào giỏ" : "Thêm"}
            showIcon={!isFeature}
            className={cn("ml-auto", isFeature && "px-4")}
          />
        </div>
      </div>
    </article>
  );
}

export function BookGrid({
  books,
  variant,
  className,
}: {
  books: Book[];
  variant?: BookCardProps["variant"];
  className?: string;
}) {
  return (
    <div className={className ?? "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-8"}>
      {books.map((book) => (
        <BookCard key={book.id} book={book} variant={variant} />
      ))}
    </div>
  );
}
