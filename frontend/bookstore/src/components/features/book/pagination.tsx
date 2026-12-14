import Link from "next/link";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils/cn";

/** First, last and the pages next to the current one; 'gap' stands for the pages left out. */
function pageItems(page: number, count: number): (number | "gap")[] {
  const shown = [...new Set([1, count, page - 1, page, page + 1])]
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b);
  return shown.flatMap((n, i) => (i > 0 && n - shown[i - 1] > 1 ? ["gap" as const, n] : [n]));
}

interface PaginationProps {
  page: number;
  totalPages: number;
  basePath: string;
  params: Record<string, string | undefined>;
  /** Id of the element to land on, for a list lower down the page. */
  hash?: string;
}

export function Pagination({ page, totalPages, basePath, params, hash }: PaginationProps) {
  if (totalPages <= 1) return null;

  function href(target: number) {
    const query = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) {
      if (val) query.set(key, val);
    }
    if (target > 1) query.set("page", String(target));
    const qs = query.toString();
    return (qs ? `${basePath}?${qs}` : basePath) + (hash ? `#${hash}` : "");
  }

  // Smaller on phones, so that the longest case (nine cells) still fits on one line.
  const cell = "flex size-8 items-center justify-center rounded-[3px] border text-sm sm:size-9";

  return (
    <nav aria-label="Phân trang" className="mt-12 flex flex-wrap items-center justify-center gap-1 sm:gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} aria-label="Trang trước" className={cn(cell, "border-line bg-surface")}>
          <Icon name="chevron-left" size={14} />
        </Link>
      )}
      {pageItems(page, totalPages).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="w-4 text-center text-sm text-muted">
            …
          </span>
        ) : (
        <Link
          key={n}
          href={href(n)}
          aria-current={n === page ? "page" : undefined}
          className={cn(
            cell,
            n === page ? "border-foreground bg-foreground text-white" : "border-line bg-surface hover:border-foreground",
          )}
        >
          {n}
        </Link>
        ),
      )}
      {page < totalPages && (
        <Link href={href(page + 1)} aria-label="Trang sau" className={cn(cell, "border-line bg-surface")}>
          <Icon name="chevron-right" size={14} />
        </Link>
      )}
    </nav>
  );
}
