import Link from "next/link";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils/cn";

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

  const cell = "flex size-9 items-center justify-center rounded-[3px] border text-sm";

  return (
    <nav aria-label="Pagination" className="mt-12 flex justify-center gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} aria-label="Previous page" className={cn(cell, "border-line bg-surface")}>
          <Icon name="chevron-left" size={14} />
        </Link>
      )}
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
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
      ))}
      {page < totalPages && (
        <Link href={href(page + 1)} aria-label="Next page" className={cn(cell, "border-line bg-surface")}>
          <Icon name="chevron-right" size={14} />
        </Link>
      )}
    </nav>
  );
}
