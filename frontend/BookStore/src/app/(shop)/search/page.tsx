import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SectionHeader } from "@/components/common/section-header";
import { AuthorCard } from "@/components/features/author/author-card";
import { BookGrid } from "@/components/features/book/book-card";
import { CategoryCard } from "@/components/features/category/category-card";
import { SearchTabs, type SearchTab } from "@/components/features/search/search-tabs";
import { SearchBox } from "@/components/layout/search-box";
import { getBooksByAuthor, search } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Search" };

const TABS: SearchTab[] = ["all", "books", "authors", "categories"];

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const params = await searchParams;
  const q = String(params.q ?? "").trim();
  const tab = TABS.find((t) => t === params.tab) ?? "all";

  if (!q) {
    return <p className="py-10 text-center text-sm text-muted">Type a title, author, or ISBN to begin.</p>;
  }

  const results = await search(q);
  const authorCounts = await Promise.all(
    results.authors.map(async (author) => (await getBooksByAuthor(author.id)).length),
  );
  const show = (section: SearchTab) => tab === "all" || tab === section;
  const empty = results.books.length + results.authors.length + results.categories.length === 0;

  return (
    <>
      <p className="mb-6 text-sm text-muted">
        Results for <span className="font-medium text-foreground">“{q}”</span>
      </p>
      <SearchTabs
        q={q}
        active={tab}
        counts={{
          books: results.books.length,
          authors: results.authors.length,
          categories: results.categories.length,
        }}
      />
      <div className="mt-10 space-y-14">
        {empty && <p className="py-10 text-center text-sm text-muted">Nothing matched your search.</p>}
        {show("books") && results.books.length > 0 && (
          <section>
            <SectionHeader eyebrow="Titles" title="Books" />
            <BookGrid books={results.books} />
          </section>
        )}
        {show("authors") && results.authors.length > 0 && (
          <section>
            <SectionHeader eyebrow="Voices" title="Authors" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {results.authors.map((author, i) => (
                <AuthorCard key={author.id} author={author} bookCount={authorCounts[i]} />
              ))}
            </div>
          </section>
        )}
        {show("categories") && results.categories.length > 0 && (
          <section>
            <SectionHeader eyebrow="Shelves" title="Categories" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.categories.map((category, i) => (
                <CategoryCard key={category.id} category={category} index={i} />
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
      <PageHeader eyebrow="Find a volume" title="Search" />
      <div className="container-page py-10">
        <SearchBox className="mb-8 max-w-xl" />
        <Suspense fallback={<p className="text-sm text-muted">Searching the stacks…</p>}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
