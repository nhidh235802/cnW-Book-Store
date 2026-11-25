import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common/section-header";
import { BookGrid } from "@/components/features/book/book-card";
import { getBooks, getCategories, getCategoryBySlug } from "@/lib/api/catalog";

export async function generateStaticParams() {
  const categories = await getCategories().catch(() => []);
  return categories.length
    ? categories.map((category) => ({ slug: category.slug }))
    : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const category = await getCategoryBySlug((await params).slug);
  return category ? { title: category.name, description: category.description || undefined } : {};
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function CategoryPageContent({ params }: { params: PageProps<"/categories/[slug]">["params"] }) {
  const category = await getCategoryBySlug((await params).slug);
  if (!category) notFound();

  const { items } = await getBooks({ category: category.slug, page: 1 });

  return (
    <>
      <PageHeader eyebrow="Shelf" title={category.name} description={category.description} />
      <div className="container-page py-12">
        {items.length > 0 ? (
          <BookGrid books={items} />
        ) : (
          <p className="py-16 text-center text-sm text-muted">This shelf is being restocked.</p>
        )}
      </div>
    </>
  );
}

export default function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Loading…</p>}>
      <CategoryPageContent params={params} />
    </Suspense>
  );
}
