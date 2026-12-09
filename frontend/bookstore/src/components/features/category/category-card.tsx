import Link from "next/link";
import type { Category } from "@/types/book";

interface CategoryCardProps {
  category: Category;
  index: number;
  bookCount?: number;
}

export function CategoryCard({ category, index, bookCount }: CategoryCardProps) {
  return (
    <Link
      href={`/categories/${category.slug}`}
      className="group flex min-h-40 flex-col justify-between rounded-xl border border-neutral-200/80 bg-white p-6 transition-all duration-200 hover:border-neutral-900 hover:shadow-sm"
    >
      <div className="flex items-center justify-between text-xs font-medium text-neutral-400">
        <span>
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="transition-transform duration-200 group-hover:translate-x-1 group-hover:text-neutral-900">
          →
        </span>
      </div>
      <div className="mt-8">
        <h3 className="font-serif text-title font-semibold text-black">{category.name}</h3>
        <p className="mt-0.5 text-meta leading-5.25 text-muted">
          {(bookCount ?? category.bookCount).toLocaleString("vi-VN")} cuốn sách
        </p>
      </div>
    </Link>
  );
}
