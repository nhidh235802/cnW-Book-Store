"use client";

import { useEffect, useState } from "react";
import { SectionHeader } from "@/components/common/section-header";
import { fetchRecommendations } from "@/lib/api/me";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { cn } from "@/lib/utils/cn";
import type { Book } from "@/types/book";
import { BookCarouselRow } from "./book-carousel-row";

const SHOWN = 10;

interface RecommendedBooksProps {
  /** Book ids the page already shows, not to be repeated here. */
  skip?: string[];
  className?: string;
}

/**
 * "Recommended for you", personal when signed in. Loaded in the browser so the page around it stays
 * cached and shared; nothing is shown until there is something to recommend.
 */
export function RecommendedBooks({ skip = [], className }: RecommendedBooksProps) {
  const signedIn = useSignedIn();
  const [books, setBooks] = useState<Book[]>([]);
  // The API sends at most 20, enough to still fill the row after dropping the skipped ones.
  const limit = Math.min(SHOWN + skip.length, 20);

  useEffect(() => {
    if (signedIn === undefined) return;
    let stale = false;
    fetchRecommendations(limit).then(
      (result) => !stale && setBooks(result),
      // An extra row: the page is complete without it.
      () => !stale && setBooks([]),
    );
    return () => {
      stale = true;
    };
  }, [signedIn, limit]);

  const shown = books.filter((book) => !skip.includes(book.id)).slice(0, SHOWN);
  if (shown.length === 0) return null;

  return (
    <section className={cn("py-16", className)}>
      <div className="container-page">
        <SectionHeader eyebrow="Dành riêng cho bạn" title="Gợi ý cho bạn" />
        <BookCarouselRow books={shown} label="Gợi ý cho bạn" />
      </div>
    </section>
  );
}
