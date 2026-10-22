import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { CategoryCard } from "@/components/features/category/category-card";
import { getCategories, getCategoryBookCounts } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const [categories, counts] = await Promise.all([getCategories(), getCategoryBookCounts()]);

  return (
    <>
      <PageHeader
        eyebrow="Taxonomy & discipline"
        title="Curated Shelves"
        description="Our collection is arranged the way a private library would be: by discipline, by temperament, and by the questions each book helps you ask."
      />
      <div className="container-page grid gap-4 py-12 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category, index) => (
          <CategoryCard
            key={category.id}
            category={category}
            index={index}
            bookCount={counts[category.slug] ?? 0}
          />
        ))}
      </div>
    </>
  );
}
