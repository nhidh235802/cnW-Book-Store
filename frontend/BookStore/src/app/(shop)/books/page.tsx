import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/common/section-header";
import { BookGrid } from "@/components/features/book/book-card";
import { Pagination } from "@/components/features/book/pagination";
import { SortSelect } from "@/components/features/book/sort-select";
import { getBooks, getCategories, isBookSort } from "@/lib/api/catalog";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "All Books" };

type SearchParams = PageProps<"/books">["searchParams"];

function param(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function Catalogue({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const category = param(params.category);
  const rawSort = param(params.sort);
  const sort = isBookSort(rawSort) ? rawSort : "featured";
  const page = Number(param(params.page)) || 1;

  const [result, categories] = await Promise.all([
    getBooks({ category, sort, page }),
    getCategories(),
  ]);

  const filterLink = (slug?: string) => {
    const query = new URLSearchParams();
    if (slug) query.set("category", slug);
    if (sort !== "featured") query.set("sort", sort);
    const qs = query.toString();
    return qs ? `/books?${qs}` : "/books";
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[200px_1fr]">
      <aside>
        <p className="eyebrow mb-4">Shelves</p>
        <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
          {[{ id: "all", slug: undefined, name: "All books" }, ...categories].map((item) => (
            <li key={item.id}>
              <Link
                href={filterLink(item.slug)}
                className={cn(
                  "block rounded-[3px] px-3 py-1.5 text-sm transition-colors",
                  item.slug === category
                    ? "bg-foreground text-white"
                    : "text-muted hover:bg-cream hover:text-foreground",
                )}
              >
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <div>
        <div className="mb-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted">
            {result.total} {result.total === 1 ? "title" : "titles"}
          </p>
          <SortSelect value={sort} params={{ category }} />
        </div>
        {result.items.length > 0 ? (
          <BookGrid books={result.items} />
        ) : (
          <p className="py-16 text-center text-sm text-muted">No books on this shelf yet.</p>
        )}
        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          basePath="/books"
          params={{ category, sort: sort === "featured" ? undefined : sort }}
        />
      </div>
    </div>
  );
}

export default function BooksPage({ searchParams }: PageProps<"/books">) {
  return (
    <>
      <PageHeader
        eyebrow="The catalogue"
        title="All Books"
        description="Every volume in the house, from enduring classics to this season’s first editions."
      />
      <div className="container-page py-12">
        <Suspense fallback={<p className="text-sm text-muted">Loading the shelves…</p>}>
          <Catalogue searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
