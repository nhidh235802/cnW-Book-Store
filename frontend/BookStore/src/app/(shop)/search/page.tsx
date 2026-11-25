import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SectionHeader } from "@/components/common/section-header";
import { AuthorCard } from "@/components/features/author/author-card";
import { BookGrid } from "@/components/features/book/book-card";
import { CategoryCard } from "@/components/features/category/category-card";
import { SearchTabs, type SearchTab } from "@/components/features/search/search-tabs";
import { SearchBox } from "@/components/layout/search-box";
import Link from "next/link";
import { search } from "@/lib/api/catalog";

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
  // The API calls category matches "collections".
  const categories = results.collections.map((c) => ({ id: c.slug, slug: c.slug, name: c.name, description: "", bookCount: c.count }));
  const show = (section: SearchTab) => tab === "all" || tab === section;
  const empty = results.books.length + results.authors.length + categories.length === 0;

  return (
    <>
      <p className="mb-6 text-sm text-muted">
        Results for <span className="font-medium text-foreground">“{q}”</span>
      </p>
      <SearchTabs
        q={q}
        active={tab}
        counts={{
          books: results.counts.books,
          authors: results.counts.authors,
          categories: results.counts.collections,
        }}
      />
      <div className="mt-10 space-y-14">
        {empty && (
          <div className="py-10 text-center text-sm text-muted">
            <p>Nothing matched your search.</p>
            {results.suggestions.length > 0 && (
              <p className="mt-3">
                Try:{" "}
                {results.suggestions.map((suggestion, i) => (
                  <span key={suggestion}>
                    {i > 0 && ", "}
                    <Link href={`/search?q=${encodeURIComponent(suggestion)}`} className="text-foreground underline underline-offset-4">
                      {suggestion}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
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
              {results.authors.map((author) => (
                <AuthorCard key={author.id} author={author} />
              ))}
            </div>
          </section>
        )}
        {show("categories") && categories.length > 0 && (
          <section>
            <SectionHeader eyebrow="Shelves" title="Categories" />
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
