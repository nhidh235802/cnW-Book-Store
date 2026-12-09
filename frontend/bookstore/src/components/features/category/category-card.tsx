import Link from "next/link";
import type { Category } from "@/types/book";

interface CategoryCardProps {
  category: Category;
  bookCount?: number;
}

export function CategoryCard({ category, bookCount }: CategoryCardProps) {
  return (
    <Link
      href={`/categories/${category.slug}`}
      className="group flex items-center justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-4 shadow-[0_2px_10px_-3px_rgba(28,25,23,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-hover hover:shadow-[0_10px_24px_-6px_rgba(28,25,23,0.12)]"
    >
      <h3 className="min-w-0 font-sans text-base font-medium tracking-tight text-neutral-900">
        {category.name}
      </h3>
      <div className="flex shrink-0 items-center gap-2.5 text-xs text-neutral-400">
        <span>{(bookCount ?? category.bookCount).toLocaleString("vi-VN")} cuốn</span>
        <span className="transition-transform duration-200 group-hover:translate-x-1 group-hover:text-neutral-900">
          →
        </span>
      </div>
    </Link>
  );
}
