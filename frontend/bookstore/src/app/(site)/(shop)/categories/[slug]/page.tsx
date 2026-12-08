import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common/section-header";
import { BookGrid } from "@/components/features/book/book-card";
import {
  getCategories,
  getCategoryBooks,
  getCategoryBySlug,
  staticParamsOrPlaceholder,
} from "@/lib/api/catalog";

export async function generateStaticParams() {
  const categories = await getCategories();
  return staticParamsOrPlaceholder("slug", categories.map((category) => category.slug));
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const category = await getCategoryBySlug((await params).slug);
  return category ? { title: category.name, description: category.childNames.join(" · ") } : {};
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function CategoryPageContent({ params }: { params: PageProps<"/categories/[slug]">["params"] }) {
  const category = await getCategoryBySlug((await params).slug);
  if (!category) notFound();

  const { items } = await getCategoryBooks(category.slug);

  return (
    <>
      <PageHeader eyebrow="Danh mục" title={category.name} description={category.childNames.join(" · ")} />
      <div className="container-page py-12">
        {items.length > 0 ? (
          <BookGrid books={items} />
        ) : (
          <p className="py-16 text-center text-sm text-muted">Danh mục này hiện chưa có sách.</p>
        )}
      </div>
    </>
  );
}

export default function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Đang tải…</p>}>
      <CategoryPageContent params={params} />
    </Suspense>
  );
}
