import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SectionHeader } from "@/components/common/section-header";
import { AuthorCard } from "@/components/features/author/author-card";
import { BookGrid } from "@/components/features/book/book-card";
import { CategoryCard } from "@/components/features/category/category-card";
import { SearchTabs, type SearchTab } from "@/components/features/search/search-tabs";
import { SearchBox } from "@/components/layout/search-box";
import { search } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Tìm kiếm" };

const TABS: SearchTab[] = ["all", "books", "authors", "categories"];

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const params = await searchParams;
  const q = String(params.q ?? "").trim();
  const tab = TABS.find((t) => t === params.tab) ?? "all";

  if (!q) {
    return <p className="py-10 text-center text-sm text-muted">Nhập tên sách, tác giả hoặc nhà xuất bản để bắt đầu.</p>;
  }

  const results = await search(q);
  const { categories } = results;
  const show = (section: SearchTab) => tab === "all" || tab === section;
  const empty = results.books.length + results.authors.length + categories.length === 0;

  return (
    <>
      <p className="mb-6 text-sm text-muted">
        Kết quả cho <span className="font-medium text-foreground">“{q}”</span>
      </p>
      <SearchTabs
        q={q}
        active={tab}
        counts={{
          books: results.bookTotal,
          authors: results.authors.length,
          categories: categories.length,
        }}
      />
      <div className="mt-10 space-y-14">
        {empty && <p className="py-10 text-center text-sm text-muted">Không tìm thấy kết quả phù hợp.</p>}
        {show("books") && results.books.length > 0 && (
          <section>
            <SectionHeader eyebrow="Sách" title="Sách" />
            <BookGrid books={results.books} />
          </section>
        )}
        {show("authors") && results.authors.length > 0 && (
          <section>
            <SectionHeader eyebrow="Tác giả" title="Tác giả" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {results.authors.map((author) => (
                <AuthorCard key={author.id} author={author} />
              ))}
            </div>
          </section>
        )}
        {show("categories") && categories.length > 0 && (
          <section>
            <SectionHeader eyebrow="Danh mục" title="Danh mục" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category, i) => (
                <CategoryCard key={category.id} category={category} index={i} bookCount={category.bookCount} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <>
      <PageHeader eyebrow="Tìm trong bộ sưu tập" title="Tìm kiếm" />
      <div className="container-page py-10">
        <SearchBox className="mb-8 max-w-xl" />
        <Suspense fallback={<p className="text-sm text-muted">Đang tìm sách…</p>}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
