import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { CategoryCard } from "@/components/features/category/category-card";
import { getCategories } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Danh mục" };

export default async function CategoriesPage() {
  const categories = await getCategories();

  return (
    <>
      <PageHeader
        eyebrow="Phân loại & chủ đề"
        title="Kệ sách được tuyển chọn"
        description="Bộ sưu tập được sắp xếp như trong một thư viện riêng: theo lĩnh vực, sở thích và những câu hỏi mà mỗi cuốn sách giúp bạn khám phá."
      />
      <div className="container-page grid gap-4 py-12 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category, index) => (
          <CategoryCard
            key={category.id}
            category={category}
            index={index}
            bookCount={category.bookCount}
          />
        ))}
      </div>
    </>
  );
}
