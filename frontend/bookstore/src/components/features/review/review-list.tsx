import Image from "next/image";
import Link from "next/link";
import { Stars } from "@/components/common/rating";
import { formatDate } from "@/lib/utils/format-date";
import type { Review } from "@/types/book";

/** Photos attached by a writer; each opens full size in a new tab. */
export function ReviewPhotos({ urls, writer }: { urls: string[]; writer: string }) {
  return (
    <ul aria-label="Ảnh đánh giá" className="mt-3 flex flex-wrap gap-2">
      {urls.map((url, index) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noreferrer">
            <Image
              src={url}
              unoptimized
              alt={`Ảnh ${index + 1} từ ${writer}`}
              width={80}
              height={80}
              className="size-20 rounded-[3px] border border-line object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Published reviews. On the shop-wide page each one also names its book. */
export function ReviewList({
  reviews,
  emptyText,
  emptyClassName,
}: {
  reviews: Review[];
  emptyText: string;
  emptyClassName?: string;
}) {
  return (
    <ul className="divide-y divide-line">
      {reviews.length === 0 && (
        <li className={emptyClassName ?? "py-4 text-sm text-muted"}>{emptyText}</li>
      )}
      {reviews.map((review) => (
        <li key={review.id} className="py-5 first:pt-0">
          <div className="flex items-center justify-between gap-4">
            <Stars value={review.rating} size={12} />
            <span className="text-[11px] text-muted">{formatDate(review.date, "short")}</span>
          </div>
          {review.book && (
            <p className="mt-2 text-xs">
              về{" "}
              <Link href={`/books/${review.book.slug}`} className="font-medium underline underline-offset-4">
                {review.book.title}
              </Link>
            </p>
          )}
          {review.title && <h3 className="mt-2 font-serif text-base break-words">{review.title}</h3>}
          {review.content && (
            <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-muted">{review.content}</p>
          )}
          {review.imageUrls.length > 0 && <ReviewPhotos urls={review.imageUrls} writer={review.userName} />}
          <p className="mt-2 text-[11px] font-medium">
            {review.userName}
            {review.verifiedPurchase && <span className="ml-2 font-normal text-muted">· Đã mua hàng</span>}
          </p>
        </li>
      ))}
    </ul>
  );
}
