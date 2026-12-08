import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/common/section-header";
import { BookGrid } from "@/components/features/book/book-card";
import { BookFiltersPanel } from "@/components/features/book/book-filters";
import { Pagination } from "@/components/features/book/pagination";
import { SortSelect } from "@/components/features/book/sort-select";
import { getBookFacets, getBooks, isBookSort } from "@/lib/api/catalog";
import { bookFilterParams, firstParam, parseBookFilters } from "@/lib/utils/book-filters";

export const metadata: Metadata = { title: "Tất cả sách" };

type SearchParams = PageProps<"/books">["searchParams"];

async function Catalogue({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filters = parseBookFilters(params);
  const rawSort = firstParam(params.sort);
  const sort = isBookSort(rawSort) ? rawSort : "featured";
  const page = Math.max(1, Math.trunc(Number(firstParam(params.page))) || 1);

  const [result, facets] = await Promise.all([getBooks({ ...filters, sort, page }), getBookFacets(filters)]);
  const urlParams = bookFilterParams(filters, sort);

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:gap-10">
      <BookFiltersPanel filters={filters} facets={facets} sort={sort} />

      <div>
        <div className="mb-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted">
            {result.total} {result.total === 1 ? "đầu sách" : "đầu sách"}
          </p>
          <SortSelect value={sort} params={urlParams} />
        </div>
        {result.items.length > 0 ? (
          <BookGrid books={result.items} />
        ) : (
          <p className="py-16 text-center text-sm text-muted">Không tìm thấy sách phù hợp với bộ lọc.</p>
        )}
        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          basePath="/books"
          params={urlParams}
        />
      </div>
    </div>
  );
}

export default function BooksPage({ searchParams }: PageProps<"/books">) {
  return (
    <>
      <PageHeader
        eyebrow="Danh mục sách"
        title="Tất cả sách"
        description="Khám phá bộ sưu tập từ những tác phẩm kinh điển vượt thời gian đến các ấn bản đầu tiên mới nhất."
      />
      <div className="container-page py-12">
        <Suspense fallback={<p className="text-sm text-muted">Đang tải danh mục sách…</p>}>
          <Catalogue searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
