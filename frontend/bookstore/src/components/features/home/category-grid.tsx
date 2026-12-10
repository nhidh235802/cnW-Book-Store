"use client";

import { useState } from "react";
import Link from "next/link";
import type { Category } from "@/types/book";

const ITEMS_PER_PAGE = 12;

function getCategoryEmoji(name: string) {
  const lower = name.toLocaleLowerCase("vi-VN");

  if (lower.includes("công nghệ") || lower.includes("tin học")) return "💻";
  if (lower.includes("địa lý") || lower.includes("du lịch")) return "🧭";
  if (lower.includes("giáo dục")) return "🎓";
  if (lower.includes("viễn tưởng") || lower.includes("kỳ ảo")) return "🚀";
  if (lower.includes("khoa học")) return "🔬";
  if (lower.includes("kiến thức") || lower.includes("kỹ năng")) return "💡";
  if (lower.includes("kinh tế") || lower.includes("marketing")) return "📈";
  if (lower.includes("lịch sử")) return "🏛️";
  if (lower.includes("nấu ăn") || lower.includes("ẩm thực")) return "🍳";
  if (lower.includes("nghệ thuật")) return "🎨";
  if (lower.includes("ngoại ngữ")) return "🌐";
  if (lower.includes("pháp luật")) return "⚖️";
  if (lower.includes("thiếu nhi")) return "🧸";
  if (lower.includes("tiểu thuyết") || lower.includes("văn học")) return "📖";
  if (lower.includes("trinh thám")) return "🕵️";
  if (lower.includes("hồi ký")) return "✒️";
  if (lower.includes("thể thao")) return "⚽";
  if (lower.includes("lãng mạn")) return "💕";
  if (lower.includes("phi hư cấu")) return "🎯";
  return "📚";
}

export function CategoryGrid({ categories }: { categories: Category[] }) {
  const [page, setPage] = useState(0);
  const totalPages = Math.ceil(categories.length / ITEMS_PER_PAGE);
  const currentPage = Math.min(page, Math.max(0, totalPages - 1));
  const visibleCategories = categories.slice(
    currentPage * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE + ITEMS_PER_PAGE,
  );

  return (
    <div className="relative w-full">
      {currentPage > 0 && (
        <button
          type="button"
          onClick={() => setPage((previous) => Math.max(0, previous - 1))}
          aria-label="Danh mục trước"
          className="absolute top-1/2 -left-4 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 shadow-md transition hover:scale-105 hover:bg-[#1F4A3C] hover:text-white"
        >
          ←
        </button>
      )}

      <div className="overflow-hidden rounded-2xl border border-line bg-[#FCFBF7] shadow-sm">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {visibleCategories.map((category) => (
            <Link
              key={category.id}
              href={`/categories/${category.slug}`}
              className="group flex flex-col items-center justify-center border-r border-b border-line/70 p-5 text-center transition-colors duration-200 hover:bg-white"
            >
              <span className="mb-3 flex size-16 items-center justify-center rounded-full bg-[#F2EDE4] text-2xl transition-transform duration-200 group-hover:scale-110 group-hover:bg-primary/10">
                {getCategoryEmoji(category.name)}
              </span>
              <span className="line-clamp-2 font-sans text-xs leading-snug font-medium text-stone-800 group-hover:text-primary sm:text-sm">
                {category.name}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {currentPage < totalPages - 1 && (
        <button
          type="button"
          onClick={() => setPage((previous) => Math.min(totalPages - 1, previous + 1))}
          aria-label="Danh mục tiếp theo"
          className="absolute top-1/2 -right-4 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 shadow-md transition hover:scale-105 hover:bg-[#1F4A3C] hover:text-white"
        >
          →
        </button>
      )}
    </div>
  );
}
